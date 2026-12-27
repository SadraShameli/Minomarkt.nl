import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import {
    cancelFulfillmentWorkflow,
    cancelOrderFulfillmentStep,
} from '@medusajs/medusa/core-flows';
import { z } from 'zod';

import {
    type FulfilledPieces,
    holdFulfilledStock,
} from '../stock/fulfilled-stock.ts';

const OrderWithFulfillments = z.object({
    fulfillments: z.array(
        z.object({
            id: z.string(),
            items: z.array(
                z.object({
                    inventory_item_id: z.string().nullable(),
                    line_item_id: z.string().nullable(),
                    quantity: z.coerce.number(),
                }),
            ),
            location_id: z.string(),
        }),
    ),
    items: z.array(
        z.object({
            detail: z.object({ fulfilled_quantity: z.coerce.number() }),
            id: z.string(),
        }),
    ),
});

interface UndoneFulfillment {
    readonly lines: { id: string; quantity: number }[];
    readonly pieces: readonly FulfilledPieces[];
}

export async function findOpenFulfillment(
    scope: MedusaContainer,
    orderId: string,
    madeBefore: Date | null = null,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: [
                    'fulfillments.canceled_at',
                    'fulfillments.created_at',
                    'fulfillments.id',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    const open = (data[0]?.fulfillments ?? []).find(
        (fulfillment) =>
            fulfillment &&
            !fulfillment.canceled_at &&
            (madeBefore === null ||
                new Date(fulfillment.created_at) < madeBefore),
    );
    return open?.id ?? null;
}

const planUndoneFulfillment = createStep(
    'plan-undone-fulfillment',
    async (
        {
            fulfillmentId,
            orderId,
        }: { fulfillmentId: string | null; orderId: string },
        { container },
    ) => {
        if (fulfillmentId === null) {
            return new StepResponse<UndoneFulfillment>({
                lines: [],
                pieces: [],
            });
        }
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph(
                {
                    entity: 'order',
                    fields: [
                        'fulfillments.id',
                        'fulfillments.items.inventory_item_id',
                        'fulfillments.items.line_item_id',
                        'fulfillments.items.quantity',
                        'fulfillments.location_id',
                        'items.detail.fulfilled_quantity',
                        'items.id',
                    ],
                    filters: { id: orderId },
                },
                { throwIfKeyNotFound: true },
            );
        const { fulfillments, items } = OrderWithFulfillments.parse(data[0]);
        const lines = items
            .map(({ detail, id }) => ({
                id,
                quantity: detail.fulfilled_quantity,
            }))
            .filter(({ quantity }) => quantity > 0);
        const open = fulfillments.find(({ id }) => id === fulfillmentId);
        return new StepResponse<UndoneFulfillment>({
            lines,
            pieces:
                open === undefined || lines.length === 0
                    ? []
                    : open.items.flatMap((item) =>
                          item.inventory_item_id === null ||
                          item.line_item_id === null
                              ? []
                              : [
                                    {
                                        itemId: item.inventory_item_id,
                                        lineId: item.line_item_id,
                                        locationId: open.location_id,
                                        pieces: item.quantity,
                                    },
                                ],
                      ),
        });
    },
);

export function cancelOpenFulfillment(
    orderId: WorkflowData<string>,
    fulfillmentId: WorkflowData<string | null>,
): void {
    const undone = planUndoneFulfillment({ fulfillmentId, orderId });
    holdFulfilledStock({ pieces: undone.pieces });
    when(
        'order-is-fulfilled',
        { undone },
        (given) => given.undone.lines.length > 0,
    ).then(() => {
        cancelOrderFulfillmentStep(
            transform({ fulfillmentId, orderId, undone }, (given) => ({
                items: given.undone.lines,
                order_id: given.orderId,
                reference: Modules.FULFILLMENT,
                reference_id: given.fulfillmentId ?? '',
            })),
        );
    });
    when(
        'order-has-open-fulfillment',
        { fulfillmentId },
        (given) => given.fulfillmentId !== null,
    ).then(() => {
        cancelFulfillmentWorkflow.runAsStep({
            input: transform({ fulfillmentId }, (given) => ({
                id: given.fulfillmentId ?? '',
            })),
        });
    });
}
