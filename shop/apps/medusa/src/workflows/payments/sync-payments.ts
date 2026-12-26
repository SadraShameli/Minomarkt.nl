import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, OrderStatus } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OrderState,
    PaymentOutcome,
    PaymentState,
} from '@minomarkt/shared/values/order';
import { subDays, subMinutes } from 'date-fns';

import { withOrderLock } from '../../lib/locks.ts';
import { readProblem } from '../../lib/problem.ts';
import { isMollieOff } from '../../modules/mollie/client.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import {
    freeAndAskMollie,
    refundAndFinish,
} from '../refunds/cancel-order.ts';
import {
    isOpenAttempt,
    lookUpAttempt,
    mayStillBePaid,
    OPEN_ATTEMPTS,
    readAttempts,
    repeatAttempt,
} from './attempts.ts';
import { handleMessage } from './handle-message.ts';
import { askMollie } from './settle-payment.ts';
import { UNPAID_STATES } from './unpaid-order.ts';
import {
    planChargebacks,
    planOpenChargebacks,
    planOutsideRefunds,
} from './sync-outside.ts';
import {
    planDifferences,
    planFailedRefunds,
    planRefunds,
    planRefundsByHand,
    planReturns,
    type SyncWork,
    wasRefused,
} from './sync-refunds.ts';

export const SYNC_PAYMENTS = 'sync-payments';

const MINUTES_PER_TURN = 4;
const MINUTES_FOR_THE_FIRST_TRY = 1;
const DAYS_BEFORE_LAST_TURN = 1;
const DAYS_WITHOUT_A_TURN = 180;
const DAYS_TO_LOOK_FOR_CANCELS = 3;
const DAYS_TO_ASK_REPLACED = 30;
const HOURLY_BEFORE_MINUTE = 5;

const resumeAttempts = createStep(
    { name: 'resume-attempts', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const record = await readRecord(
            container.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        const attempts = await readAttempts(container, orderId);
        const creating = attempts.filter(
            (attempt) =>
                isOpenAttempt(attempt) &&
                attempt.state === PaymentState.Creating,
        );
        for (const attempt of creating) {
            await repeatAttempt(container, attempt, record);
        }
        const replaced = attempts.filter(
            (attempt) =>
                attempt.state === PaymentState.Replaced &&
                attempt.mollie_id === null &&
                mayStillBePaid(attempt),
        );
        for (const attempt of replaced) {
            await lookUpAttempt(container, attempt);
        }
        return new StepResponse(creating.length + replaced.length);
    },
);

const resumePayments = createWorkflow(
    'resume-payments',
    (input: WorkflowData<{ orderId: string }>) =>
        new WorkflowResponse(
            withOrderLock(input.orderId, () => resumeAttempts(input)),
        ),
);

export function startOfLists(lastTurnAt: Date | null, now: Date): Date {
    return lastTurnAt === null
        ? subDays(now, DAYS_WITHOUT_A_TURN)
        : subDays(lastTurnAt, DAYS_BEFORE_LAST_TURN);
}

async function readStartOfLists(scope: MedusaContainer): Promise<Date> {
    const [last] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { job: SYNC_PAYMENTS, complete: true },
            { order: { started_at: 'DESC' }, take: 1 },
        );
    return startOfLists(last ? new Date(last.started_at) : null, new Date());
}

async function planMessages(scope: MedusaContainer): Promise<SyncWork[]> {
    const messages = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMollieMessages(
            {
                handled_at: null,
                received_at: {
                    $lte: subMinutes(new Date(), MINUTES_FOR_THE_FIRST_TRY),
                },
            },
            { order: { received_at: 'ASC' } },
        );
    return messages.map(
        ({ id }) =>
            () =>
                handleMessage(scope, { messageId: id }),
    );
}

async function readUnfinished(
    scope: MedusaContainer,
    before: Date,
): Promise<string[]> {
    const unpaid = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { state: [...UNPAID_STATES] },
            { select: ['id', 'order_id'] },
        );
    const booked = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments({
            created_at: { $lte: before },
            order_id: unpaid.map((record) => record.order_id),
            outcome: PaymentOutcome.Booked,
        });
    return booked.map((attempt) => attempt.order_id);
}

async function askAgain(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    await resumePayments(scope).run({ input: { orderId } });
    try {
        await askMollie(scope, orderId);
    } catch (error) {
        const { state } = await readRecord(
            scope.resolve<OrdersService>(ORDERS_MODULE),
            orderId,
        );
        if (
            state !== OrderState.WaitingForPayment ||
            readProblem(error)?.code !== ProblemCode.PaymentUnanswered
        ) {
            throw error;
        }
    }
}

async function planAttempts(scope: MedusaContainer): Promise<SyncWork[]> {
    const now = new Date();
    const before = subMinutes(now, MINUTES_FOR_THE_FIRST_TRY);
    const attempts = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments({
            created_at: { $lte: before },
            outcome: PaymentOutcome.None,
            $or: [
                { state: [...OPEN_ATTEMPTS, PaymentState.Paid] },
                {
                    state: PaymentState.Replaced,
                    created_at: { $gte: subDays(now, DAYS_TO_ASK_REPLACED) },
                },
            ],
        });
    const orderIds = new Set([
        ...attempts.map((attempt) => attempt.order_id),
        ...(await readUnfinished(scope, before)),
    ]);
    return [...orderIds].map((orderId) => () => askAgain(scope, orderId));
}

async function goOnWithCancel(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if (!(await freeAndAskMollie(scope, orderId))) {
        return;
    }
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [[request], refunds, money] = await Promise.all([
        orders.listOrderStateChanges(
            { order_id: orderId, to_state: OrderState.CancelRequested },
            { order: { changed_at: 'DESC' }, take: 1 },
        ),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
        readOrderMoney(scope, orderId),
    ]);
    const needsOwner =
        money.leftToRefundCents > 0 &&
        wasRefused(refunds, request ? new Date(request.changed_at) : null);
    if (!needsOwner && money.onTheWayCents === 0) {
        await refundAndFinish(scope, orderId);
    }
}

async function planCancels(scope: MedusaContainer): Promise<SyncWork[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const settled = subMinutes(new Date(), MINUTES_FOR_THE_FIRST_TRY);
    const [requested, cancelled] = await Promise.all([
        orders.listOrderRecords(
            {
                state: OrderState.CancelRequested,
                updated_at: { $lte: settled },
            },
            { select: ['id', 'order_id'] },
        ),
        orders.listOrderRecords(
            {
                state: OrderState.Cancelled,
                ended_at: {
                    $gte: subDays(new Date(), DAYS_TO_LOOK_FOR_CANCELS),
                    $lte: settled,
                },
            },
            { select: ['id', 'order_id'] },
        ),
    ]);
    const stillOpen =
        cancelled.length === 0
            ? []
            : await scope.resolve(Modules.ORDER).listOrders(
                  {
                      id: cancelled.map((record) => record.order_id),
                      status: { $ne: OrderStatus.CANCELED },
                  },
                  { select: ['id'] },
              );
    return [
        ...requested.map((record) => record.order_id),
        ...stillOpen.map(({ id }) => id),
    ].map((orderId) => () => goOnWithCancel(scope, orderId));
}

async function hasNothingAtMollie(scope: MedusaContainer): Promise<boolean> {
    if (!(await isMollieOff())) {
        return false;
    }
    const [payment] = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listMolliePayments({}, { select: ['id'], take: 1 });
    return payment === undefined;
}

export async function syncPayments(
    scope: MedusaContainer,
): Promise<{ handled: number }> {
    const startedAt = new Date();
    const since = await readStartOfLists(scope);
    const skipsLists = await hasNothingAtMollie(scope);
    const plans: (() => Promise<SyncWork[]>)[] = [
        () => planMessages(scope),
        () => planAttempts(scope),
        ...(skipsLists
            ? []
            : [
                  () => planOutsideRefunds(scope, since),
                  () => planChargebacks(scope, since),
              ]),
        ...(startedAt.getMinutes() < HOURLY_BEFORE_MINUTE
            ? [() => planOpenChargebacks(scope)]
            : []),
        () => planRefunds(scope),
        () => planFailedRefunds(scope),
        () => planRefundsByHand(scope),
        () => planReturns(scope),
        () => planDifferences(scope),
        () => planCancels(scope),
    ];
    const faults: unknown[] = [];
    let handled = 0;
    const attempt = async <Result>(
        work: () => Promise<Result>,
    ): Promise<Result | null> => {
        if (subMinutes(new Date(), MINUTES_PER_TURN) >= startedAt) {
            throw new Error('Comparing with Mollie took too long.');
        }
        try {
            return await work();
        } catch (fault) {
            faults.push(fault);
            return null;
        }
    };
    for (const plan of plans) {
        for (const work of (await attempt(plan)) ?? []) {
            await attempt(work);
            handled += 1;
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not everything matches Mollie.');
    }
    return { handled };
}
