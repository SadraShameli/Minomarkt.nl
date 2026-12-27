import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { updateFulfillmentWorkflow } from '@medusajs/medusa/core-flows';
import { OrderState } from '@minomarkt/shared/values/order';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { PointsCause } from '../../modules/points/service.ts';
import { requireLastChange } from './log-step.ts';
import { settleOrderPoints } from './order-points.ts';
import { readOrderPoints } from './read-order-points.ts';
import type { StepOfFulfillment } from './undo-ready.ts';

const takeCashBack = createStep(
    'take-cash-back',
    async ({ orderId }: { orderId: string }, { container }) => {
        const payments = container.resolve<PaymentsService>(PAYMENTS_MODULE);
        const [cash] = await payments.listCashPayments(
            { order_id: orderId, taken_back_at: null },
            { take: 1 },
        );
        if (!cash) {
            return new StepResponse<string | null, string | null>(null, null);
        }
        const { changed_at, person } = await requireLastChange(
            container,
            orderId,
        );
        const [note] = await container
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderNotes(
                {
                    created_at: { $gte: changed_at },
                    order_id: orderId,
                    person,
                },
                { order: { created_at: 'ASC' }, take: 1 },
            );
        await payments.updateCashPayments({
            id: cash.id,
            taken_back_at: new Date(),
            taken_back_by: person,
            taken_back_reason: note?.text ?? null,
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

export const takePickupBack = createWorkflow(
    'take-pickup-back',
    (input: WorkflowData<StepOfFulfillment>) => {
        const order = { orderId: input.orderId };
        takeCashBack(order);
        bringPlaceBack(order);
        settleOrderPoints(readPointsOfStepBack(order));
        when(
            'fulfillment-was-delivered',
            { input },
            (given) => given.input.fulfillmentId !== null,
        ).then(() => {
            updateFulfillmentWorkflow.runAsStep({
                input: transform({ input }, (given) => ({
                    delivered_at: null,
                    id: given.input.fulfillmentId ?? '',
                })),
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);
