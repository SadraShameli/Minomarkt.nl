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
import { UNPAID_STATES } from '@minomarkt/shared/values/order-steps';
import { ActorKind } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { readProblem } from '~/lib/problem';
import { StepKind } from '~/modules/orders/history';
import { writeRefused } from '~/modules/staff/access/log';
import { finishStoppedChange } from '~/workflows/orders/settle-difference';
import { withMoneyFirst } from '~/workflows/orders/whole-order';
import { askMollie } from '~/workflows/payments/settle-payment';
import {
    changeState,
    checkState,
    readOrderRecord,
    refuseOrder,
} from '~/workflows/place/change-state';
import { readOrderMoney } from '~/workflows/place/read-order-money';

import { finishCancel } from './finish-cancel';
import { freeCancelled } from './free-cancelled';
import { RefundAnswer, sendRefund, type SentRefund } from './send-refund';

type RefundReason = Pick<
    Parameters<typeof sendRefund>[1],
    'person' | 'reason' | 'source'
>;

const BY_THE_SYSTEM: RefundReason = {
    person: null,
    reason: '',
    source: RefundSource.System,
};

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
        const { state } = await readOrderRecord(container, orderId);
        if (!mayCancel(input, state)) {
            return refuseOrder(container, orderId);
        }
        return new StepResponse(state);
    },
);

const requestCancel = createWorkflow(
    'cancel-shop-order',
    (input: WorkflowData<CancelOrderInput>) => {
        withMoneyFirst(input.orderId, () => {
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
        try {
            await finishCancel(scope).run({ input: { orderId } });
        } catch (error) {
            const problem = readProblem(error);
            if (
                problem?.code !== ProblemCode.AlreadyDone ||
                problem.values.state !== OrderState.Cancelled
            ) {
                throw error;
            }
        }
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
        await finishStoppedChange(scope, orderId);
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
