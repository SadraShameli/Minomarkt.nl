import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    transform,
    when,
} from '@medusajs/framework/workflows-sdk';
import {
    adjustInventoryLevelsStep,
    cancelFulfillmentWorkflow,
    cancelOrderFulfillmentStep,
    createReservationsStep,
} from '@medusajs/medusa/core-flows';
import { z } from 'zod';

const OrderToUndo = z.object({
    fulfillments: z
        .array(
            z
                .object({
                    canceled_at: z.unknown(),
                    id: z.string(),
                    items: z.array(
                        z.object({
                            inventory_item_id: z.string().nullable(),
                            line_item_id: z.string().nullable(),
                            quantity: z.coerce.number(),
                        }),
                    ),
                    location_id: z.string(),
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

interface UsedPieces {
    readonly itemId: string;
    readonly lineId: string;
    readonly locationId: string;
    readonly pieces: number;
}

interface FulfillmentToUndo {
    readonly fulfillmentId: string | null;
    readonly lines: { id: string; quantity: number }[];
    readonly pieces: readonly UsedPieces[];
}

async function notReturnedYet(
    scope: MedusaContainer,
    used: readonly UsedPieces[],
): Promise<UsedPieces[]> {
    if (used.length === 0) {
        return [];
    }
    const inventory = scope.resolve(Modules.INVENTORY);
    const [held, levels] = await Promise.all([
        inventory.listReservationItems({
            line_item_id: used.map(({ lineId }) => lineId),
        }),
        inventory.listInventoryLevels({
            inventory_item_id: used.map(({ itemId }) => itemId),
        }),
    ]);
    return used.filter(
        ({ itemId, lineId, locationId }) =>
            levels.some(
                (level) =>
                    level.inventory_item_id === itemId &&
                    level.location_id === locationId,
            ) && !held.some((row) => row.line_item_id === lineId),
    );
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
        const { fulfillments, items } = OrderToUndo.parse(data[0]);
        const open = fulfillments?.find((one) => one && !one.canceled_at);
        if (!open) {
            return new StepResponse<FulfillmentToUndo>({
                fulfillmentId: null,
                lines: [],
                pieces: [],
            });
        }
        const lines = (items ?? [])
            .map(({ detail, id }) => ({
                id,
                quantity: detail.fulfilled_quantity,
            }))
            .filter(({ quantity }) => quantity > 0);
        const used = open.items.flatMap(
            ({ inventory_item_id: itemId, line_item_id: lineId, quantity }) =>
                itemId !== null &&
                lineId !== null &&
                lines.some(({ id }) => id === lineId)
                    ? [
                          {
                              itemId,
                              lineId,
                              locationId: open.location_id,
                              pieces: quantity,
                          },
                      ]
                    : [],
        );
        return new StepResponse<FulfillmentToUndo>({
            fulfillmentId: open.id,
            lines,
            pieces: await notReturnedYet(container, used),
        });
    },
);

export function cancelOpenFulfillment(orderId: string): void {
    const plan = planUndo({ orderId });
    createReservationsStep(
        transform({ plan }, (given) =>
            given.plan.pieces.map((one) => ({
                allow_backorder: true,
                inventory_item_id: one.itemId,
                line_item_id: one.lineId,
                location_id: one.locationId,
                quantity: one.pieces,
            })),
        ),
    );
    adjustInventoryLevelsStep(
        transform({ plan }, (given) =>
            given.plan.pieces.map((one) => ({
                adjustment: one.pieces,
                inventory_item_id: one.itemId,
                location_id: one.locationId,
            })),
        ),
    );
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
