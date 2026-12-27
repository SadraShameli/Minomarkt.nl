import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';

import {
    type StockAdjustment,
    underStockLock,
    withAdjustedStock,
} from './stock-levels.ts';

export interface FulfilledPieces extends StockAdjustment {
    readonly lineId: string;
}

interface HeldAgain extends StockAdjustment {
    readonly id: string;
}

async function readUsedNow(
    scope: MedusaContainer,
    pieces: readonly FulfilledPieces[],
): Promise<FulfilledPieces[]> {
    if (pieces.length === 0) {
        return [];
    }
    const inventory = scope.resolve(Modules.INVENTORY);
    const [held, levels] = await Promise.all([
        inventory.listReservationItems({
            line_item_id: pieces.map(({ lineId }) => lineId),
        }),
        inventory.listInventoryLevels({
            inventory_item_id: pieces.map(({ itemId }) => itemId),
        }),
    ]);
    return pieces.filter(
        ({ itemId, lineId, locationId }) =>
            levels.some(
                (level) =>
                    level.inventory_item_id === itemId &&
                    level.location_id === locationId,
            ) &&
            !held.some(
                (row) =>
                    row.line_item_id === lineId &&
                    row.inventory_item_id === itemId,
            ),
    );
}

export const holdFulfilledStock = createStep(
    'hold-fulfilled-stock',
    async (
        { pieces }: { pieces: readonly FulfilledPieces[] },
        { container },
    ) => {
        const held = await underStockLock(container, pieces, async () => {
            const used = await readUsedNow(container, pieces);
            if (used.length === 0) {
                return [];
            }
            const rows = await withAdjustedStock(
                container,
                used,
                (inventory, context) =>
                    inventory.createReservationItems(
                        used.map((one) => ({
                            allow_backorder: true,
                            inventory_item_id: one.itemId,
                            line_item_id: one.lineId,
                            location_id: one.locationId,
                            quantity: one.pieces,
                        })),
                        context,
                    ),
            );
            return used.map(
                ({ itemId, locationId, pieces: count }, place): HeldAgain => ({
                    id: rows[place]?.id ?? '',
                    itemId,
                    locationId,
                    pieces: -count,
                }),
            );
        });
        return new StepResponse(held.length, held);
    },
    async (held, { container }) => {
        if (!held || held.length === 0) {
            return;
        }
        await underStockLock(container, held, () =>
            withAdjustedStock(container, held, (inventory, context) =>
                inventory.softDeleteReservationItems(
                    held.map(({ id }) => id),
                    undefined,
                    context,
                ),
            ),
        );
    },
);
