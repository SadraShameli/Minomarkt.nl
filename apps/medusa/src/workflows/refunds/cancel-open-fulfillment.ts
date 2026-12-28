import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
} from '@medusajs/framework/workflows-sdk';
import {
    cancelFulfillmentWorkflow,
    cancelOrderFulfillmentStep,
    updateFulfillmentWorkflow,
} from '@medusajs/medusa/core-flows';
import { z } from 'zod';

import { returnDishStock } from '~/workflows/stock/dish-stock';

const OrderToUndo = z.object({
    fulfillments: z
        .array(
            z
                .object({
                    canceled_at: z.unknown(),
                    delivered_at: z.unknown(),
                    id: z.string(),
                })
                .nullish(),
        )
        .nullish(),
    items: z
        .array(
            z.object({
                detail: z.object({ fulfilled_quantity: z.coerce.number() }),
                id: z.string(),
            }),
        )
        .nullish(),
});

interface FulfillmentToUndo {
    readonly fulfillmentId: string | null;
    readonly isDelivered: boolean;
    readonly lines: { id: string; quantity: number }[];
}

const planUndo = createStep(
    'plan-undone-fulfillment',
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
                        'items.detail.fulfilled_quantity',
                        'items.id',
                    ],
                    filters: { id: orderId },
                },
                { throwIfKeyNotFound: true },
            );
        const { fulfillments, items } = OrderToUndo.parse(data[0]);
        const open = fulfillments?.find((one) => one && !one.canceled_at);
        return new StepResponse<FulfillmentToUndo>({
            fulfillmentId: open?.id ?? null,
            isDelivered: Boolean(open?.delivered_at),
            lines: open
                ? (items ?? [])
                      .map(({ detail, id }) => ({
                          id,
                          quantity: detail.fulfilled_quantity,
                      }))
                      .filter(({ quantity }) => quantity > 0)
                : [],
        });
    },
);

export function cancelOpenFulfillment(orderId: string): void {
    const plan = planUndo({ orderId });
    returnDishStock({ orderId });
    when(
        'order-is-fulfilled',
        { plan },
        (given) => given.plan.lines.length > 0,
    ).then(() => {
        cancelOrderFulfillmentStep(
            transform({ orderId, plan }, (given) => ({
                items: given.plan.lines,
                order_id: given.orderId,
                reference: Modules.FULFILLMENT,
                reference_id: given.plan.fulfillmentId ?? '',
            })),
        );
    });
    when(
        'open-fulfillment-was-delivered',
        { plan },
        (given) => given.plan.isDelivered,
    ).then(() => {
        updateFulfillmentWorkflow.runAsStep({
            input: transform({ plan }, (given) => ({
                delivered_at: null,
                id: given.plan.fulfillmentId ?? '',
            })),
        });
    });
    when(
        'order-has-open-fulfillment',
        { plan },
        (given) => given.plan.fulfillmentId !== null,
    ).then(() => {
        cancelFulfillmentWorkflow.runAsStep({
            input: transform({ plan }, (given) => ({
                id: given.plan.fulfillmentId ?? '',
            })),
        });
    });
}
