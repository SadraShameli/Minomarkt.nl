import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    OrderChangeStatus,
} from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    cancelBeginOrderEditWorkflow,
    emitEventStep,
} from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CancelOrderInput } from '@minomarkt/shared/shapes/refund';
import {
    OrderState,
    PaymentOutcome,
    PaymentState,
    RefundSource,
} from '@minomarkt/shared/values/order';
import { ActorKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withOrderLock } from '../../lib/locks.ts';
import { readProblem, throwProblem } from '../../lib/problem.ts';
import {
    readLastChange,
    readRecord,
    StepKind,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { writeRefused } from '../../modules/staff/access/log.ts';
import { logAction } from '../access/log-action.ts';
import {
    type OrderPointsInput,
    settleOrderPoints,
} from '../orders/order-points.ts';
import { readOrderPoints } from '../orders/read-order-points.ts';
import { readAttempts } from '../payments/attempts.ts';
import { closeAttempt } from '../payments/close-attempt.ts';
import { settlePayment } from '../payments/settle-payment.ts';
import {
    changeState,
    checkState,
    idOfActor,
    readStateOfNow,
} from '../place/change-state.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { freeChoiceStock } from '../stock/choice-stock.ts';
import {
    cancelOpenFulfillment,
    findOpenFulfillment,
} from './cancel-open-fulfillment.ts';
import { finishCancel } from './finish-cancel.ts';
import { freePlaceAndCoupons } from './free-holds.ts';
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

const planCancel = createStep(
    'plan-cancel',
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
        const { data: changes } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
                entity: 'order_change',
                fields: ['id'],
                filters: {
                    order_id: orderId,
                    change_type: 'edit',
                    status: [
                        OrderChangeStatus.PENDING,
                        OrderChangeStatus.REQUESTED,
                    ],
                },
            });
        const [money, points, fulfillmentId] = await Promise.all([
            readOrderMoney(container, orderId),
            readOrderPoints(
                container,
                orderId,
                PointsCause.Cancelled,
                OrderState.CancelRequested,
            ),
            findOpenFulfillment(container, orderId),
        ]);
        return new StepResponse<{
            from: OrderState;
            fulfillmentId: string | null;
            hasOpenChange: boolean;
            points: OrderPointsInput;
            refundCents: number;
        }>({
            from: state,
            fulfillmentId,
            hasOpenChange: changes.length > 0,
            points,
            refundCents: money.leftToRefundCents,
        });
    },
);

const noteReason = createStep(
    'note-cancel-reason',
    async ({ actor, orderId, reason }: CancelOrderInput, { container }) => {
        const text = reason.trim();
        if (text === '') {
            return new StepResponse<string | null, string | null>(null, null);
        }
        const note = await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .createOrderNotes({
                order_id: orderId,
                text,
                person: idOfActor(actor),
                from_customer:
                    actor.kind === ActorKind.Customer ||
                    actor.kind === ActorKind.Guest,
            });
        return new StepResponse<string | null, string | null>(
            note.id,
            note.id,
        );
    },
    async (noteId, { container }) => {
        if (noteId) {
            await container
                .resolve<OrdersService>(ORDERS_MODULE)
                .deleteOrderNotes(noteId);
        }
    },
);

const requestCancel = createWorkflow(
    'cancel-shop-order',
    (input: WorkflowData<CancelOrderInput>) => {
        withOrderLock(input.orderId, () => {
            const order = { orderId: input.orderId };
            const step = transform({ input }, ({ input: given }) => ({
                orderId: given.orderId,
                to: OrderState.CancelRequested,
                kind: StepKind.Forward,
                seenState: given.seenState ?? null,
            }));
            checkState(step);
            const plan = planCancel(input);
            when(
                'cancelled-order-has-open-change',
                { plan },
                (given) => given.plan.hasOpenChange,
            ).then(() => {
                cancelBeginOrderEditWorkflow.runAsStep({
                    input: { order_id: input.orderId },
                });
            });
            closeAttempt(order);
            freePlaceAndCoupons(order);
            settleOrderPoints(plan.points);
            freeChoiceStock(order);
            noteReason(input);
            logAction(
                transform({ input, plan }, (given) => ({
                    person: given.input.actor,
                    channel: given.input.channel,
                    action: StaffAction.OrderCancel,
                    subject: given.input.orderId,
                    result: ActionResult.Done,
                    details: {
                        cause: given.input.cause,
                        from: given.plan.from,
                        refundCents: given.plan.refundCents,
                    },
                    key: given.input.key,
                })),
            );
            emitEventStep({
                eventName: ShopEvent.OrderChanged,
                data: order,
            });
            changeState(
                transform({ input, step }, (given) => ({
                    ...given.step,
                    actor: given.input.actor,
                    channel: given.input.channel,
                    cause: given.input.cause,
                    reason: null,
                    holdUntil: null,
                })),
            );
            cancelOpenFulfillment(input.orderId, plan.fulfillmentId);
        });
        return new WorkflowResponse(input.orderId);
    },
);

async function settlePaidAttempts(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const paid = (await readAttempts(scope, orderId)).filter(
        ({ outcome, state }) =>
            state === PaymentState.Paid && outcome === PaymentOutcome.None,
    );
    for (const { id } of paid) {
        await settlePayment(scope, { orderId, paymentId: id });
    }
}

export async function continueCancel(
    scope: MedusaContainer,
    orderId: string,
    refund: RefundReason = BY_THE_SYSTEM,
): Promise<SentRefund[]> {
    await settlePaidAttempts(scope, orderId);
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
