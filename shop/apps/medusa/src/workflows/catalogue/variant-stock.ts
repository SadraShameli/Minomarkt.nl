import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { type StockPlace, underStockLock } from '../stock/stock-levels.ts';

export interface StockWish {
    readonly name: string;
    readonly seen: number | null;
    readonly stock: number | null;
    readonly variantId: string;
}

export interface VariantStock {
    readonly held: number;
    readonly isCounted: boolean;
    readonly itemId: string | null;
    readonly locationId: string | null;
    readonly stock: number;
    readonly variantId: string;
}

interface ChangedStock {
    readonly added: number;
    readonly madeItemId: string | null;
    readonly previous: VariantStock;
}

const StoredVariants = z.array(
    z.object({
        id: z.string(),
        inventory_items: z
            .array(
                z
                    .object({
                        inventory: z
                            .object({
                                id: z.string(),
                                location_levels: z.array(
                                    z.object({
                                        location_id: z.string(),
                                        reserved_quantity: z.coerce.number(),
                                        stocked_quantity: z.coerce.number(),
                                    }),
                                ),
                            })
                            .nullish(),
                    })
                    .nullable(),
            )
            .nullish(),
        manage_inventory: z.boolean(),
    }),
);

export async function readVariantStock(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<ReadonlyMap<string, VariantStock>> {
    if (variantIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_variant',
            fields: [
                'id',
                'manage_inventory',
                'inventory_items.inventory.id',
                'inventory_items.inventory.location_levels.location_id',
                'inventory_items.inventory.location_levels.reserved_quantity',
                'inventory_items.inventory.location_levels.stocked_quantity',
            ],
            filters: { id: [...variantIds] },
        });
    return new Map(
        StoredVariants.parse(data).map((variant) => {
            const item = variant.inventory_items?.[0]?.inventory ?? null;
            const level = item?.location_levels[0];
            return [
                variant.id,
                {
                    held: level?.reserved_quantity ?? 0,
                    isCounted: variant.manage_inventory,
                    itemId: item?.id ?? null,
                    locationId: level?.location_id ?? null,
                    stock: level?.stocked_quantity ?? 0,
                    variantId: variant.id,
                },
            ];
        }),
    );
}

export function countedStock(
    stock: VariantStock | undefined,
): number | null {
    return stock?.isCounted ? stock.stock : null;
}

function linkOf(variantId: string, itemId: string) {
    return {
        [Modules.PRODUCT]: { variant_id: variantId },
        [Modules.INVENTORY]: { inventory_item_id: itemId },
    };
}

async function ensureItem(
    scope: MedusaContainer,
    { name, variantId }: StockWish,
    { itemId }: VariantStock,
): Promise<{ id: string; isNew: boolean }> {
    if (itemId !== null) {
        return { id: itemId, isNew: false };
    }
    const { id } = await scope
        .resolve(Modules.INVENTORY)
        .createInventoryItems({ requires_shipping: true, title: name });
    await scope.resolve(ContainerRegistrationKeys.LINK).create({
        ...linkOf(variantId, id),
        data: { required_quantity: 1 },
    });
    return { id, isNew: true };
}

function refuseUnseen({ name, seen }: StockWish, now: number | null): void {
    if (now !== seen) {
        throwProblem(ProblemCode.StockChanged, { name, now });
    }
}

function moveLevel(
    scope: MedusaContainer,
    place: StockPlace,
    move: (now: number) => number,
): Promise<number> {
    return underStockLock(scope, [place], async () => {
        const inventory = scope.resolve(Modules.INVENTORY);
        const level = await inventory.retrieveInventoryLevelByItemAndLocation(
            place.itemId,
            place.locationId,
        );
        const now = Number(level.stocked_quantity);
        const wanted = move(now);
        await inventory.updateInventoryLevels([
            {
                inventory_item_id: place.itemId,
                location_id: place.locationId,
                stocked_quantity: wanted,
            },
        ]);
        return wanted - now;
    });
}

async function makeLevel(
    scope: MedusaContainer,
    itemId: string,
    stock: number,
): Promise<void> {
    const [store] = await scope.resolve(Modules.STORE).listStores();
    if (!store?.default_location_id) {
        throw new Error('The shop has no place for its stock.');
    }
    await scope.resolve(Modules.INVENTORY).createInventoryLevels([
        {
            inventory_item_id: itemId,
            location_id: store.default_location_id,
            stocked_quantity: stock,
        },
    ]);
}

async function count(
    scope: MedusaContainer,
    variantId: string,
    isCounted: boolean,
): Promise<void> {
    await scope
        .resolve(Modules.PRODUCT)
        .updateProductVariants(variantId, { manage_inventory: isCounted });
}

async function putStock(
    scope: MedusaContainer,
    wish: StockWish,
    previous: VariantStock,
): Promise<ChangedStock> {
    const { stock, variantId } = wish;
    const { isCounted, locationId } = previous;
    refuseUnseen(wish, countedStock(previous));
    if (stock === null) {
        await count(scope, variantId, false);
        return { added: 0, madeItemId: null, previous };
    }
    const item = await ensureItem(scope, wish, previous);
    let added = 0;
    if (locationId === null) {
        await makeLevel(scope, item.id, stock);
    } else {
        added = await moveLevel(
            scope,
            { itemId: item.id, locationId },
            (now) => {
                if (isCounted) {
                    refuseUnseen(wish, now);
                }
                return stock;
            },
        );
    }
    if (!isCounted) {
        await count(scope, variantId, true);
    }
    return { added, madeItemId: item.isNew ? item.id : null, previous };
}

async function takeStockBack(
    scope: MedusaContainer,
    changed: readonly ChangedStock[],
): Promise<void> {
    for (const { added, madeItemId, previous } of changed) {
        const { isCounted, itemId, locationId, variantId } = previous;
        await count(scope, variantId, isCounted);
        if (madeItemId !== null) {
            await scope
                .resolve(ContainerRegistrationKeys.LINK)
                .dismiss(linkOf(variantId, madeItemId));
            await scope
                .resolve(Modules.INVENTORY)
                .deleteInventoryItems([madeItemId]);
        } else if (itemId !== null && locationId !== null) {
            await moveLevel(
                scope,
                { itemId, locationId },
                (now) => now - added,
            );
        }
    }
}

export const writeVariantStock = createStep(
    'write-variant-stock',
    async (
        { wishes }: { wishes: readonly StockWish[] },
        { container },
    ) => {
        const stored = await readVariantStock(
            container,
            wishes.map(({ variantId }) => variantId),
        );
        const changed: ChangedStock[] = [];
        try {
            for (const wish of wishes) {
                const previous = stored.get(wish.variantId);
                if (!previous) {
                    throw new Error(`Variant ${wish.variantId} is gone.`);
                }
                if (countedStock(previous) !== wish.stock) {
                    changed.push(await putStock(container, wish, previous));
                }
            }
        } catch (error) {
            await takeStockBack(container, changed);
            throw error;
        }
        return new StepResponse(null, changed);
    },
    async (changed, { container }) => {
        await takeStockBack(container, changed ?? []);
    },
);
