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
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ORDER_STATE_NAMES } from '@minomarkt/emails/lib/names';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CorrectStepInput } from '@minomarkt/shared/shapes/order';
import { OrderState, RefundState } from '@minomarkt/shared/values/order';
import { CORRECT_STEPS } from '@minomarkt/shared/values/order-steps';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { readLastChange, StepKind } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { logAction } from '../access/log-action.ts';
import {
    changeState,
    readAllowedStep,
    readStateOfNow,
} from '../place/change-state.ts';
import { findOpenFulfillment } from '../refunds/cancel-open-fulfillment.ts';
import { readLineOfStep } from './log-step.ts';
import { checkedOrderId, orRefuse } from './staff-step.ts';
import { takePickupBack } from './take-pickup-back.ts';
import { undoReady } from './undo-ready.ts';
import { withWholeOrder } from './whole-order.ts';

interface CorrectionPlan {
    readonly fulfillmentId: string | null;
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
        const plan: CorrectionPlan = {
            fulfillmentId: await findOpenFulfillment(container, orderId),
            to,
        };
        return new StepResponse(plan);
    },
);

function noteOf(
    { reason, seenState }: CorrectStepInput,
    to: OrderState,
): string {
    return `Stap teruggezet van ‘${ORDER_STATE_NAMES[seenState]}’ naar ‘${ORDER_STATE_NAMES[to]}’: ${reason}`;
}

export const correctStep = createWorkflow(
    'correct-step',
    (input: WorkflowData<CorrectStepInput>) => {
        const orderId = checkedOrderId(input);
        const changed = withWholeOrder(orderId, () => {
            const plan = planCorrection(input);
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
                    note: noteOf(given.input, given.plan.to),
                    orderId: given.input.orderId,
                    reason: null,
                    seenState: given.input.seenState,
                    to: given.plan.to,
                })),
            );
            logAction(readLineOfStep({ orderId }));
            when(
                'ready-was-a-mistake',
                { input },
                (given) => given.input.seenState === OrderState.Ready,
            ).then(() => {
                undoReady.runAsStep({
                    input: { fulfillmentId: plan.fulfillmentId, orderId },
                });
            });
            when(
                'pickup-was-a-mistake',
                { input },
                (given) => given.input.seenState === OrderState.PickedUp,
            ).then(() => {
                takePickupBack.runAsStep({
                    input: { fulfillmentId: plan.fulfillmentId, orderId },
                });
            });
            return step;
        });
        return new WorkflowResponse(changed);
    },
);
