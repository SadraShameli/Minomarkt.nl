import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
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
    adjustInventoryLevelsStep,
    createRemoteLinkStep,
    deleteReservationsStep,
    registerOrderFulfillmentStep,
} from '@medusajs/medusa/core-flows';
import { z } from 'zod';

import { idsOf } from '~/lib/ids-of';

import { readReservations } from '../stock/dish-stock.ts';
import {
    completeReady,
    linesToFulfil,
    OrderedPieces,
} from './complete-ready.ts';

const Fulfillments = z
    .array(z.object({ canceled_at: z.unknown(), id: z.string() }).nullish())
    .transform((rows) => rows.filter((row) => row != null));

const readHalfReady = createStep(
    'read-half-ready',
    async ({ orderId }: { orderId: string }, { container }) => {
        const query = container.resolve(ContainerRegistrationKeys.QUERY);
        const { data: orders } = await query.graph(
            {
                entity: 'order',
                fields: [
                    'fulfillments.canceled_at',
                    'fulfillments.id',
                    'items.detail.fulfilled_quantity',
                    'items.id',
                    'items.quantity',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
        const items = OrderedPieces.parse(orders[0]?.items ?? []);
        const linked = Fulfillments.parse(orders[0]?.fulfillments ?? []);
        const { data: made } = await query.graph({
            entity: 'fulfillment',
            fields: ['canceled_at', 'id'],
            filters: { items: { line_item_id: idsOf(items) } },
        });
        const open = [...linked, ...Fulfillments.parse(made)].find(
            ({ canceled_at }) => !canceled_at,
        );
        const isLinked = linked.some(({ id }) => id === open?.id);
        const lines = linesToFulfil(items);
        const held = await readReservations(
            container,
            items.map(({ id }) => ({ lineId: id })),
        );
        const wasStockTaken = isLinked || lines.length === 0;
        return new StepResponse({
            fulfillmentId: open?.id ?? null,
            heldIds: idsOf(held),
            isLinked,
            lines,
            stockToTake: wasStockTaken
                ? []
                : held.map(({ itemId, locationId, pieces }) => ({
                      adjustment: -pieces,
                      inventory_item_id: itemId,
                      location_id: locationId,
                  })),
        });
    },
);

export const repairReady = createWorkflow(
    'repair-ready',
    (input: WorkflowData<{ orderId: string }>) => {
        const { orderId } = input;
        const half = readHalfReady({ orderId });
        when(
            'nothing-was-fulfilled',
            { half },
            (given) => given.half.fulfillmentId === null,
        ).then(() => {
            completeReady.runAsStep({ input: { orderId } });
        });
        when(
            'fulfillment-is-not-linked',
            { half },
            (given) =>
                given.half.fulfillmentId !== null && !given.half.isLinked,
        ).then(() => {
            createRemoteLinkStep(
                transform({ half, orderId }, (given) => [
                    {
                        [Modules.ORDER]: { order_id: given.orderId },
                        [Modules.FULFILLMENT]: {
                            fulfillment_id: given.half.fulfillmentId ?? '',
                        },
                    },
                ]),
            );
        });
        when(
            'order-does-not-know-the-fulfillment',
            { half },
            (given) =>
                given.half.fulfillmentId !== null &&
                given.half.lines.length > 0,
        ).then(() => {
            registerOrderFulfillmentStep(
                transform({ half, orderId }, (given) => ({
                    items: given.half.lines,
                    order_id: given.orderId,
                    reference: Modules.FULFILLMENT,
                    reference_id: given.half.fulfillmentId ?? '',
                })),
            );
        });
        when(
            'stock-is-still-held',
            { half },
            (given) =>
                given.half.fulfillmentId !== null &&
                given.half.heldIds.length > 0,
        ).then(() => {
            adjustInventoryLevelsStep(half.stockToTake);
            deleteReservationsStep(half.heldIds);
        });
        return new WorkflowResponse(orderId);
    },
);
