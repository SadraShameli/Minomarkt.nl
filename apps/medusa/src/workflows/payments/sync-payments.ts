import type { MedusaContainer } from '@medusajs/framework/types';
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
import { UNPAID_STATES } from '@minomarkt/shared/values/order-steps';
import { subDays, subMinutes } from 'date-fns';

import { readProblem } from '~/lib/problem';
import { isMollieOff } from '~/modules/mollie/client';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { stoppedChange } from '~/workflows/orders/settle-difference';
import { withMoneyFirst } from '~/workflows/orders/whole-order';
import { readOrderRecord } from '~/workflows/place/change-state';
import { stoppedCancel } from '~/workflows/refunds/stopped-cancel';

import {
    isOpenAttempt,
    lookUpAttempt,
    mayStillBePaid,
    OPEN_ATTEMPTS,
    readAttempts,
    repeatAttempt,
} from './attempts';
import { planCheckoutWarnings } from './checkout-warning';
import { handleMessage } from './handle-message';
import { askMollie } from './settle-payment';
import {
    planChargebacks,
    planOpenChargebacks,
    planOutsideRefunds,
} from './sync-outside';
import {
    planDifferences,
    planFailedRefunds,
    planRefunds,
    planRefundsByHand,
    planReturns,
    planUntoldRefunds,
    type SyncWork,
} from './sync-refunds';

export const SYNC_PAYMENTS = 'sync-payments';

export interface StoppedWork {
    readonly find: (scope: MedusaContainer, settled: Date) => Promise<string[]>;
    readonly finish: (scope: MedusaContainer, orderId: string) => Promise<void>;
}

const STOPPED_WORK: readonly StoppedWork[] = [stoppedChange, stoppedCancel];

const MINUTES_PER_TURN = 4;
const MINUTES_FOR_THE_FIRST_TRY = 1;
const DAYS_BEFORE_LAST_TURN = 1;
const DAYS_WITHOUT_A_TURN = 180;
const DAYS_TO_ASK_REPLACED = 30;
const HOURLY_BEFORE_MINUTE = 5;

const resumeAttempts = createStep(
    { name: 'resume-attempts', maxRetries: 0 },
    async ({ orderId }: { orderId: string }, { container }) => {
        const [record, attempts] = await Promise.all([
            readOrderRecord(container, orderId),
            readAttempts(container, orderId),
        ]);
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
            withMoneyFirst(input.orderId, () => resumeAttempts(input)),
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
        const { state } = await readOrderRecord(scope, orderId);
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
    const [attempts, unfinished] = await Promise.all([
        scope.resolve<PaymentsService>(PAYMENTS_MODULE).listMolliePayments({
            created_at: { $lte: before },
            outcome: PaymentOutcome.None,
            $or: [
                { state: [...OPEN_ATTEMPTS, PaymentState.Paid] },
                {
                    state: PaymentState.Replaced,
                    created_at: { $gte: subDays(now, DAYS_TO_ASK_REPLACED) },
                },
                { state: PaymentState.Replaced, paid_at: { $ne: null } },
            ],
        }),
        readUnfinished(scope, before),
    ]);
    const orderIds = new Set([
        ...attempts.map((attempt) => attempt.order_id),
        ...unfinished,
    ]);
    return [...orderIds].map((orderId) => () => askAgain(scope, orderId));
}

async function planStoppedWork(
    scope: MedusaContainer,
    settled: Date,
): Promise<SyncWork[]> {
    const found = await Promise.all(
        STOPPED_WORK.map(async ({ find, finish }) => {
            const orderIds = await find(scope, settled);
            return orderIds.map((orderId) => () => finish(scope, orderId));
        }),
    );
    return found.flat();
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
    const settled = subMinutes(startedAt, MINUTES_FOR_THE_FIRST_TRY);
    const [since, skipsLists] = await Promise.all([
        readStartOfLists(scope),
        hasNothingAtMollie(scope),
    ]);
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
        () => planReturns(scope, settled),
        () => planDifferences(scope),
        () => planStoppedWork(scope, settled),
        () => planUntoldRefunds(scope, settled),
        () => planCheckoutWarnings(scope, startedAt),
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
        } catch (error) {
            faults.push(error);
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
