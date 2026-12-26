import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    Modules,
} from '@medusajs/framework/utils';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { z } from 'zod';

import { underStockLock } from '../stock/stock-levels.ts';

export interface StockWish {
    readonly name: string;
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

async function putLevel(
    scope: MedusaContainer,
    itemId: string,
    locationId: string | null,
    stock: number,
): Promise<void> {
    const inventory = scope.resolve(Modules.INVENTORY);
    if (locationId !== null) {
        await underStockLock(scope, [{ itemId, locationId }], () =>
            inventory.updateInventoryLevels([
                {
                    inventory_item_id: itemId,
                    location_id: locationId,
                    stocked_quantity: stock,
                },
            ]),
        );
        return;
    }
    const [store] = await scope.resolve(Modules.STORE).listStores();
    if (!store?.default_location_id) {
        throw new Error('The shop has no place for its stock.');
    }
    await inventory.createInventoryLevels([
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
    if (stock === null) {
        await count(scope, variantId, false);
        return { madeItemId: null, previous };
    }
    const item = await ensureItem(scope, wish, previous);
    await putLevel(scope, item.id, previous.locationId, stock);
    if (!previous.isCounted) {
        await count(scope, variantId, true);
    }
    return { madeItemId: item.isNew ? item.id : null, previous };
}

async function takeStockBack(
    scope: MedusaContainer,
    changed: readonly ChangedStock[],
): Promise<void> {
    for (const { madeItemId, previous } of changed) {
        const { isCounted, itemId, locationId, stock, variantId } = previous;
        await count(scope, variantId, isCounted);
        if (madeItemId !== null) {
            await scope
                .resolve(ContainerRegistrationKeys.LINK)
                .dismiss(linkOf(variantId, madeItemId));
            await scope
                .resolve(Modules.INVENTORY)
                .deleteInventoryItems([madeItemId]);
        } else if (itemId !== null && locationId !== null) {
            await putLevel(scope, itemId, locationId, stock);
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
