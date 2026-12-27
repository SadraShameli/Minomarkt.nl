import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CancelOrderInput } from '@minomarkt/shared/shapes/refund';
import { OrderState, RefundSource } from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readProblem, throwProblem } from '../../lib/problem.ts';
import {
    readLastChange,
    readRecord,
    StepKind,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { writeRefused } from '../../modules/staff/access/log.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { askMollie } from '../payments/settle-payment.ts';
import {
    changeState,
    checkState,
    readStateOfNow,
} from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { finishCancel } from './finish-cancel.ts';
import { freeCancelled } from './free-cancelled.ts';
import {
    RefundAnswer,
    sendRefund,
    type SentRefund,
} from './send-refund.ts';

type RefundReason = Pick<
    Parameters<typeof sendRefund>[1],
    'person' | 'reason' | 'source'
>;

const BY_THE_SYSTEM: RefundReason = {
    person: null,
    reason: '',
    source: RefundSource.System,
};

const UNPAID_STATES: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

export function mayCancel(
    { actor }: Pick<CancelOrderInput, 'actor'>,
    state: OrderState,
): boolean {
    return (
        actor.kind === ActorKind.Staff ||
        actor.kind === ActorKind.System ||
        UNPAID_STATES.includes(state)
    );
}

const checkCanceller = createStep(
    'check-canceller',
    async (input: CancelOrderInput, { container }) => {
        const { orderId } = input;
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const { state } = await readRecord(orders, orderId);
        if (!mayCancel(input, state)) {
            throwProblem(
                ProblemCode.NotPossibleNow,
                await readStateOfNow(
                    container,
                    state,
                    await readLastChange(orders, orderId),
                ),
            );
        }
        return new StepResponse(state);
    },
);

const requestCancel = createWorkflow(
    'cancel-shop-order',
    (input: WorkflowData<CancelOrderInput>) => {
        withWholeOrder(input.orderId, () => {
            const order = { orderId: input.orderId };
            const step = transform({ input }, ({ input: given }) => ({
                orderId: given.orderId,
                to: OrderState.CancelRequested,
                kind: StepKind.Forward,
                seenState: given.seenState ?? null,
            }));
            checkState(step);
            checkCanceller(input);
            changeState(
                transform({ input, step }, (given) => ({
                    ...given.step,
                    actor: given.input.actor,
                    channel: given.input.channel,
                    cause: given.input.cause,
                    reason: null,
                    holdUntil: null,
                    note: given.input.reason,
                })),
            );
            emitEventStep({
                eventName: ShopEvent.OrderChanged,
                data: order,
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);

export async function freeAndAskMollie(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    try {
        await freeCancelled(scope).run({ input: { orderId } });
        await askMollie(scope, orderId);
        return true;
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.PaymentUnanswered) {
            return false;
        }
        throw error;
    }
}

export async function refundAndFinish(
    scope: MedusaContainer,
    orderId: string,
    refund: RefundReason = BY_THE_SYSTEM,
): Promise<SentRefund[]> {
    const { leftToRefundCents } = await readOrderMoney(scope, orderId);
    const refunds =
        leftToRefundCents > 0
            ? await sendRefund(scope, {
                  ...refund,
                  orderId,
                  amountCents: leftToRefundCents,
              })
            : [];
    const { leftToRefundCents: left, onTheWayCents } = await readOrderMoney(
        scope,
        orderId,
    );
    const isAccepted = refunds.every(
        ({ answer }) => answer === RefundAnswer.Accepted,
    );
    if (isAccepted && left === 0 && onTheWayCents === 0) {
        await finishCancel(scope).run({ input: { orderId } });
    }
    return refunds;
}

export async function continueCancel(
    scope: MedusaContainer,
    orderId: string,
    refund: RefundReason = BY_THE_SYSTEM,
): Promise<SentRefund[]> {
    return (await freeAndAskMollie(scope, orderId))
        ? refundAndFinish(scope, orderId, refund)
        : [];
}

export async function startCancel(
    scope: MedusaContainer,
    input: CancelOrderInput,
): Promise<SentRefund[]> {
    const { actor, channel, orderId, reason } = input;
    try {
        await requestCancel(scope).run({ input });
    } catch (error) {
        const problem = readProblem(error);
        if (problem && actor.kind === ActorKind.Staff) {
            await writeRefused(scope, actor, {
                action: StaffAction.OrderCancel,
                channel,
                details: { problem: problem.code },
                subject: orderId,
            });
        }
        throw error;
    }
    return continueCancel(
        scope,
        orderId,
        actor.kind === ActorKind.Staff
            ? {
                  person: { id: actor.staffId, name: actor.name },
                  reason,
                  source: RefundSource.Staff,
              }
            : BY_THE_SYSTEM,
    );
}
