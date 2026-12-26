import type { MedusaContainer } from '@medusajs/framework/types';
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
    emitEventStep,
    updateFulfillmentWorkflow,
} from '@medusajs/medusa/core-flows';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CorrectStepInput } from '@minomarkt/shared/shapes/order';
import { OrderState, RefundState } from '@minomarkt/shared/values/order';
import { CORRECT_STEPS } from '@minomarkt/shared/values/order-steps';
import { ActorKind } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { withOrderLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import { readLastChange, StepKind } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { logAction } from '../access/log-action.ts';
import {
    changeState,
    idOfActor,
    readAllowedStep,
    readStateOfNow,
} from '../place/change-state.ts';
import {
    cancelOpenFulfillment,
    findOpenFulfillment,
} from '../refunds/cancel-open-fulfillment.ts';
import { addNote } from '../staff-orders/add-note.ts';
import { freeChoiceStock, holdChoiceStock } from '../stock/choice-stock.ts';
import { settleOrderPoints } from './order-points.ts';
import { readOrderPoints } from './read-order-points.ts';
import { checkedOrderId, orRefuse } from './staff-step.ts';

interface CorrectionPlan {
    readonly fulfillmentToCancel: string | null;
    readonly fulfillmentToReopen: string | null;
    readonly to: OrderState;
}

export async function readStepBack(
    scope: MedusaContainer,
    { orderId, seenState }: Pick<CorrectStepInput, 'orderId' | 'seenState'>,
): Promise<OrderState> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const last = await readLastChange(orders, orderId);
    const refuse = async (): Promise<never> =>
        throwProblem(
            ProblemCode.NotPossibleNow,
            await readStateOfNow(scope, last?.to_state ?? null, last),
        );
    const [to] = CORRECT_STEPS[seenState];
    if (to === undefined) {
        return refuse();
    }
    await readAllowedStep(scope, {
        kind: StepKind.Correction,
        orderId,
        seenState,
        to,
    });
    if (seenState === OrderState.PickedUp) {
        const givenBack = await scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords(
                {
                    cash_payment_id: { $ne: null },
                    order_id: orderId,
                    state: { $ne: RefundState.Failed },
                },
                { take: 1 },
            );
        if (givenBack.length > 0) {
            return refuse();
        }
    }
    return to;
}

const planCorrection = createStep(
    'plan-correction',
    async (input: CorrectStepInput, { container }) => {
        const { actor, channel, orderId, seenState } = input;
        const to = await orRefuse(
            container,
            {
                action: StaffAction.OrderCorrectStep,
                actor,
                channel,
                subject: orderId,
            },
            () => readStepBack(container, input),
        );
        const open = await findOpenFulfillment(container, orderId);
        const plan: CorrectionPlan = {
            fulfillmentToCancel: seenState === OrderState.Ready ? open : null,
            fulfillmentToReopen:
                seenState === OrderState.PickedUp ? open : null,
            to,
        };
        return new StepResponse(plan);
    },
);

const takeCashBack = createStep(
    'take-cash-back',
    async ({ actor, orderId, reason }: CorrectStepInput, { container }) => {
        const payments = container.resolve<PaymentsService>(PAYMENTS_MODULE);
        const [cash] = await payments.listCashPayments(
            { order_id: orderId, taken_back_at: null },
            { take: 1 },
        );
        if (!cash) {
            return new StepResponse<string | null, string | null>(null, null);
        }
        await payments.updateCashPayments({
            id: cash.id,
            taken_back_at: new Date(),
            taken_back_by: idOfActor(actor),
            taken_back_reason: reason,
        });
        return new StepResponse<string | null, string | null>(
            cash.id,
            cash.id,
        );
    },
    async (cashId, { container }) => {
        if (cashId) {
            await container
                .resolve<PaymentsService>(PAYMENTS_MODULE)
                .updateCashPayments({
                    id: cashId,
                    taken_back_at: null,
                    taken_back_by: null,
                    taken_back_reason: null,
                });
        }
    },
);

const bringPlaceBack = createStep(
    'bring-place-back',
    async ({ orderId }: { orderId: string }, { container }) => {
        await container
            .resolve<PickupService>(PICKUP_MODULE)
            .bringBack(container, orderId);
        return new StepResponse(orderId, orderId);
    },
    async (orderId, { container }) => {
        if (orderId) {
            await container
                .resolve<PickupService>(PICKUP_MODULE)
                .free(container, { orderId });
        }
    },
);

const readPointsOfStepBack = createStep(
    'read-points-of-step-back',
    async ({ orderId }: { orderId: string }, { container }) =>
        new StepResponse(
            await readOrderPoints(
                container,
                orderId,
                PointsCause.StepBack,
                OrderState.Ready,
            ),
        ),
);

const takePickupBack = createWorkflow(
    'take-pickup-back',
    (input: WorkflowData<CorrectStepInput>) => {
        const order = { orderId: input.orderId };
        takeCashBack(input);
        bringPlaceBack(order);
        settleOrderPoints(readPointsOfStepBack(order));
        return new WorkflowResponse(input.orderId);
    },
);

const holdStockAgain = createWorkflow(
    'hold-choice-stock-again',
    (input: WorkflowData<{ orderId: string }>) => {
        freeChoiceStock(input);
        holdChoiceStock(
            transform({ input }, (given) => ({
                allowBackorder: true,
                lines: null,
                orderId: given.input.orderId,
            })),
        );
        return new WorkflowResponse(input.orderId);
    },
);

function noteOf(
    { actor, channel, key, orderId, reason, seenState }: CorrectStepInput,
    to: OrderState,
) {
    if (actor.kind !== ActorKind.Staff) {
        throw new Error('Only a person puts a step back.');
    }
    return {
        actor,
        channel,
        key,
        orderId,
        text: `Stap teruggezet van ‘${ORDER_STATE_NAMES[seenState]}’ naar ‘${ORDER_STATE_NAMES[to]}’: ${reason}`,
    };
}

export const correctStep = createWorkflow(
    'correct-step',
    (input: WorkflowData<CorrectStepInput>) => {
        const orderId = checkedOrderId(input);
        const changed = withOrderLock(orderId, () => {
            const plan = planCorrection(input);
            when(
                'pickup-was-a-mistake',
                { input },
                (given) => given.input.seenState === OrderState.PickedUp,
            ).then(() => {
                takePickupBack.runAsStep({ input });
            });
            when(
                'fulfillment-is-not-delivered',
                { plan },
                (given) => given.plan.fulfillmentToReopen !== null,
            ).then(() => {
                updateFulfillmentWorkflow.runAsStep({
                    input: transform({ plan }, (given) => ({
                        delivered_at: null,
                        id: given.plan.fulfillmentToReopen ?? '',
                    })),
                });
            });
            when(
                'ready-was-a-mistake',
                { input },
                (given) => given.input.seenState === OrderState.Ready,
            ).then(() => {
                holdStockAgain.runAsStep({ input: { orderId } });
            });
            addNote.runAsStep({
                input: transform({ input, plan }, (given) =>
                    noteOf(given.input, given.plan.to),
                ),
            });
            emitEventStep({
                eventName: ShopEvent.OrderChanged,
                data: { orderId },
            });
            const step = changeState(
                transform({ input, plan }, (given) => ({
                    actor: given.input.actor,
                    cause: null,
                    channel: given.input.channel,
                    holdUntil: null,
                    kind: StepKind.Correction,
                    orderId: given.input.orderId,
                    reason: null,
                    seenState: given.input.seenState,
                    to: given.plan.to,
                })),
            );
            logAction(
                transform({ input, step }, (given) => ({
                    action: StaffAction.OrderCorrectStep,
                    channel: given.input.channel,
                    details: {
                        from: given.step.from ?? undefined,
                        to: given.step.to,
                    },
                    key: given.input.key,
                    person: given.input.actor,
                    result: ActionResult.Done,
                    subject: given.input.orderId,
                })),
            );
            cancelOpenFulfillment(orderId, plan.fulfillmentToCancel);
            return step;
        });
        return new WorkflowResponse(changed);
    },
);
