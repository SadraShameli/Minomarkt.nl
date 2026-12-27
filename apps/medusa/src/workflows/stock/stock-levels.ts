import type { SqlEntityManager } from '@medusajs/framework/mikro-orm/knex';
import type {
    Context,
    DAL,
    IInventoryService,
    MedusaContainer,
} from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    MedusaContextType,
    MedusaError,
    Modules,
} from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { inTransaction } from '~/lib/in-transaction';
import { throwProblem } from '~/lib/problem';

const Pieces = z.coerce.number();

const WAIT_SECONDS = 30;
const HOLD_SECONDS = 10;

export interface StockPlace {
    readonly itemId: string;
    readonly locationId: string;
}

export interface StockItem extends StockPlace {
    readonly allowBackorder: boolean;
    readonly dishId: string;
    readonly id: string;
    readonly lowAt: number | null;
    readonly name: string;
    readonly variantId: string;
}

export interface StockChange {
    readonly after: number;
    readonly before: number;
    readonly dishId: string;
    readonly lowAt: number | null;
    readonly name: string;
    readonly variantId: string;
}

export interface StockAdjustment extends StockPlace {
    readonly pieces: number;
}

export type FreePieces = Map<string, number>;

const CountedVariants = z.array(
    z.object({
        id: z.string(),
        allow_backorder: z.boolean(),
        inventory_items: z.array(
            z.object({
                inventory_item_id: z.string(),
                inventory: z.object({
                    location_levels: z.array(
                        z.object({ location_id: z.string() }),
                    ),
                }),
            }),
        ),
        product: z.object({
            id: z.string(),
            title: z.string(),
            dish_details: z
                .object({ low_stock_at: z.number().nullable() })
                .nullish(),
        }),
    }),
);

function placeKey({ itemId, locationId }: StockPlace): string {
    return `${itemId}:${locationId}`;
}

export function underStockLock<Result>(
    scope: MedusaContainer,
    places: readonly StockPlace[],
    work: () => Promise<Result>,
): Promise<Result> {
    const itemIds = [...new Set(places.map(({ itemId }) => itemId))].toSorted();
    if (itemIds.length === 0) {
        return work();
    }
    return scope.resolve(Modules.LOCKING).execute(itemIds, work, {
        timeout: WAIT_SECONDS,
        expire: HOLD_SECONDS,
    });
}

function hasRepository(
    service: IInventoryService,
): service is IInventoryService & {
    readonly baseRepository_: DAL.RepositoryService;
} {
    return 'baseRepository_' in service;
}

export function withAdjustedStock<Result>(
    scope: MedusaContainer,
    adjustments: readonly StockAdjustment[],
    work: (
        inventory: IInventoryService,
        context: Context,
        manager: SqlEntityManager,
    ) => Promise<Result>,
): Promise<Result> {
    const inventory = scope.resolve(Modules.INVENTORY);
    if (!hasRepository(inventory)) {
        throw new Error('The stock of Medusa has no database of its own.');
    }
    return inTransaction(
        inventory.baseRepository_,
        async (transactionManager) => {
            const context: Context = {
                __type: MedusaContextType,
                transactionManager,
            };
            for (const { itemId, locationId, pieces } of adjustments) {
                if (pieces !== 0) {
                    await inventory.adjustInventory(
                        itemId,
                        locationId,
                        pieces,
                        context,
                    );
                }
            }
            return work(inventory, context, transactionManager);
        },
    );
}

export async function readStockItems(
    scope: MedusaContainer,
    variantIds: readonly string[],
): Promise<Map<string, StockItem>> {
    if (variantIds.length === 0) {
        return new Map();
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'product_variant',
            fields: [
                'id',
                'allow_backorder',
                'inventory_items.inventory_item_id',
                'inventory_items.inventory.location_levels.location_id',
                'product.id',
                'product.title',
                'product.dish_details.low_stock_at',
            ],
            filters: { id: [...new Set(variantIds)], manage_inventory: true },
        });
    return new Map(
        CountedVariants.parse(data).map((variant) => {
            const [link] = variant.inventory_items;
            const [level] = link?.inventory.location_levels ?? [];
            if (link === undefined || level === undefined) {
                throw new MedusaError(
                    MedusaError.Types.INVALID_DATA,
                    `Variant ${variant.id} counts stock without a place.`,
                );
            }
            return [
                variant.id,
                {
                    allowBackorder: variant.allow_backorder,
                    dishId: variant.product.id,
                    id: variant.product.id,
                    itemId: link.inventory_item_id,
                    locationId: level.location_id,
                    lowAt: variant.product.dish_details?.low_stock_at ?? null,
                    name: variant.product.title,
                    variantId: variant.id,
                },
            ];
        }),
    );
}

export async function readFreePieces(
    scope: MedusaContainer,
    places: readonly StockPlace[],
): Promise<FreePieces> {
    if (places.length === 0) {
        return new Map();
    }
    const levels = await scope.resolve(Modules.INVENTORY).listInventoryLevels({
        inventory_item_id: [...new Set(places.map(({ itemId }) => itemId))],
    });
    return new Map(
        levels.map((level) => [
            placeKey({
                itemId: level.inventory_item_id,
                locationId: level.location_id,
            }),
            Pieces.parse(level.available_quantity),
        ]),
    );
}

export function freePiecesAt(free: FreePieces, place: StockPlace): number {
    return free.get(placeKey(place)) ?? 0;
}

export function addFreePieces(
    free: FreePieces,
    place: StockPlace,
    pieces: number,
): void {
    free.set(placeKey(place), freePiecesAt(free, place) + pieces);
}

export function takePieces(
    free: FreePieces,
    item: StockItem,
    pieces: number,
    allowBackorder: boolean,
    owed = 0,
): StockChange {
    const before = freePiecesAt(free, item);
    const after = before - pieces;
    if (after < -owed && !allowBackorder && !item.allowBackorder) {
        throwProblem(ProblemCode.NotEnoughStock, {
            item: { id: item.id, name: item.name },
            left: Math.max(0, before + owed),
        });
    }
    addFreePieces(free, item, -pieces);
    const { dishId, lowAt, name, variantId } = item;
    return { after, before, dishId, lowAt, name, variantId };
}
