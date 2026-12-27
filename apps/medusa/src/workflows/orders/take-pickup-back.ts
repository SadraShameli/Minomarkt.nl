import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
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
import { z } from 'zod';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { PointsCause } from '~/modules/points/service';

import { settleOrderPoints } from './order-points.ts';
import { readOrderPoints } from './read-order-points.ts';

const Fulfillments = z.array(
    z
        .object({
            canceled_at: z.unknown(),
            delivered_at: z.unknown(),
            id: z.string(),
        })
        .nullish(),
);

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
        const orders = container.resolve<OrdersService>(ORDERS_MODULE);
        const [change] = await orders.listOrderStateChanges(
            { order_id: orderId, to_state: OrderState.Ready },
            { order: { changed_at: 'DESC', id: 'DESC' }, take: 1 },
        );
        if (!change) {
            throw new Error(`Order ${orderId} never went back to ready.`);
        }
        const { changed_at: changedAt, person } = change;
        const [note] = await orders.listOrderNotes(
            { created_at: { $gte: changedAt }, order_id: orderId, person },
            { order: { created_at: 'ASC' }, take: 1 },
        );
        await payments.updateCashPayments({
            id: cash.id,
            taken_back_at: new Date(),
            taken_back_by: person,
            taken_back_reason: note?.text ?? null,
        });
        return new StepResponse<string | null, string | null>(cash.id, cash.id);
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

const readDelivered = createStep(
    'read-delivered-fulfillment',
    async ({ orderId }: { orderId: string }, { container }) => {
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph(
                {
                    entity: 'order',
                    fields: [
                        'fulfillments.canceled_at',
                        'fulfillments.delivered_at',
                        'fulfillments.id',
                    ],
                    filters: { id: orderId },
                },
                { throwIfKeyNotFound: true },
            );
        const delivered = Fulfillments.parse(data[0]?.fulfillments ?? []).find(
            (one) => one && !one.canceled_at && one.delivered_at,
        );
        return new StepResponse({ id: delivered?.id ?? null });
    },
);

export const takePickupBack = createWorkflow(
    'take-pickup-back',
    (input: WorkflowData<{ orderId: string }>) => {
        const order = { orderId: input.orderId };
        takeCashBack(order);
        bringPlaceBack(order);
        settleOrderPoints(readPointsOfStepBack(order));
        const delivered = readDelivered(order);
        when(
            'fulfillment-was-delivered',
            { delivered },
            (given) => given.delivered.id !== null,
        ).then(() => {
            updateFulfillmentWorkflow.runAsStep({
                input: transform({ delivered }, (given) => ({
                    delivered_at: null,
                    id: given.delivered.id ?? '',
                })),
            });
        });
        return new WorkflowResponse(input.orderId);
    },
);
