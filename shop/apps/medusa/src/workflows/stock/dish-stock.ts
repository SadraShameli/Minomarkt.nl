import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { z } from 'zod';

import { reportStock } from './report-stock.ts';
import {
    freePiecesAt,
    readFreePieces,
    readStockItems,
    type StockChange,
    type StockPlace,
    takePieces,
    underStockLock,
} from './stock-levels.ts';

const GIVEN_BACK = 'dish-back';

export interface DishStockOfOrder {
    readonly orderId: string;
}

export interface HoldDishStock extends DishStockOfOrder {
    readonly allowBackorder: boolean;
}

export interface GiveBackDishStock extends DishStockOfOrder {
    readonly key: string;
    readonly lines: readonly {
        readonly lineId: string;
        readonly pieces: number;
    }[];
}

interface DishLine {
    readonly lineId: string;
    readonly openPieces: number;
    readonly variantId: string;
}

interface UsedPieces extends StockPlace {
    readonly lineId: string;
    readonly pieces: number;
}

interface GivenBackRow extends UsedPieces {
    readonly externalId: string;
    readonly id: string;
}

interface Reservation extends StockPlace {
    readonly id: string;
    readonly lineId: string;
    readonly pieces: number;
}

interface FreedDishStock {
    readonly givenBack: readonly GivenBackRow[];
    readonly reservations: readonly Reservation[];
}

const DishLines = z.array(
    z.object({
        id: z.string(),
        quantity: z.coerce.number(),
        variant_id: z.string().nullable(),
        detail: z.object({ fulfilled_quantity: z.coerce.number() }),
    }),
);

const Fulfillments = z.array(
    z.object({
        canceled_at: z.unknown(),
        location_id: z.string(),
        items: z.array(
            z.object({
                inventory_item_id: z.string().nullable(),
                line_item_id: z.string().nullable(),
                quantity: z.coerce.number(),
            }),
        ),
    }),
);

const GivenBackRows = z.array(
    z.object({
        id: z.string(),
        external_id: z.string(),
        inventory_item_id: z.string(),
        location_id: z.string(),
        metadata: z.object({ lineId: z.string(), pieces: z.number() }),
    }),
);

const LaterReservations = z.array(
    z.object({
        id: z.string(),
        inventory_item_id: z.string(),
        location_id: z.string(),
        quantity: z.coerce.number(),
    }),
);

function givenBackId(lineId: string, key: string): string {
    return `${GIVEN_BACK}:${lineId}:${key}`;
}

function idsOf(rows: readonly { readonly id: string }[]): string[] {
    return rows.map(({ id }) => id);
}

async function readDishLines(
    scope: MedusaContainer,
    orderId: string,
): Promise<DishLine[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: [
                    'items.id',
                    'items.quantity',
                    'items.variant_id',
                    'items.detail.fulfilled_quantity',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    return DishLines.parse(data[0]?.items ?? []).flatMap((line) =>
        line.variant_id === null
            ? []
            : [
                  {
                      lineId: line.id,
                      openPieces:
                          line.quantity - line.detail.fulfilled_quantity,
                      variantId: line.variant_id,
                  },
              ],
    );
}

async function readReservations(
    scope: MedusaContainer,
    lines: readonly DishLine[],
): Promise<Reservation[]> {
    if (lines.length === 0) {
        return [];
    }
    const rows = await scope
        .resolve(Modules.INVENTORY)
        .listReservationItems({
            line_item_id: lines.map(({ lineId }) => lineId),
        });
    return rows.flatMap((row) =>
        row.line_item_id
            ? [
                  {
                      id: row.id,
                      itemId: row.inventory_item_id,
                      lineId: row.line_item_id,
                      locationId: row.location_id,
                      pieces: Number(row.quantity),
                  },
              ]
            : [],
    );
}

async function readGivenBack(
    scope: MedusaContainer,
    lineIds: readonly string[],
): Promise<GivenBackRow[]> {
    if (lineIds.length === 0) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'reservation',
            fields: [
                'id',
                'external_id',
                'inventory_item_id',
                'location_id',
                'metadata',
            ],
            filters: {
                $or: lineIds.map((lineId) => ({
                    external_id: { $like: givenBackId(lineId, '%') },
                })),
            },
        });
    return GivenBackRows.parse(data).map((row) => ({
        externalId: row.external_id,
        id: row.id,
        itemId: row.inventory_item_id,
        lineId: row.metadata.lineId,
        locationId: row.location_id,
        pieces: row.metadata.pieces,
    }));
}

async function readUsedPieces(
    scope: MedusaContainer,
    orderId: string,
): Promise<UsedPieces[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: [
                    'fulfillments.canceled_at',
                    'fulfillments.location_id',
                    'fulfillments.items.inventory_item_id',
                    'fulfillments.items.line_item_id',
                    'fulfillments.items.quantity',
                ],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    return Fulfillments.parse(data[0]?.fulfillments ?? [])
        .filter(({ canceled_at }) => !canceled_at)
        .flatMap(({ items, location_id }) =>
            items.flatMap((item) =>
                item.inventory_item_id === null || item.line_item_id === null
                    ? []
                    : [
                          {
                              itemId: item.inventory_item_id,
                              lineId: item.line_item_id,
                              locationId: location_id,
                              pieces: item.quantity,
                          },
                      ],
            ),
        );
}

async function adjustStock(
    scope: MedusaContainer,
    rows: readonly UsedPieces[],
    direction: 1 | -1,
): Promise<void> {
    if (rows.length > 0) {
        await scope.resolve(Modules.INVENTORY).adjustInventory(
            rows.map(({ itemId, locationId, pieces }) => ({
                adjustment: direction * pieces,
                inventoryItemId: itemId,
                locationId,
            })),
        );
    }
}

const holdDishStockStep = createStep(
    'hold-dish-stock',
    async ({ allowBackorder, orderId }: HoldDishStock, { container }) => {
        const lines = await readDishLines(container, orderId);
        const held = new Set(
            (await readReservations(container, lines)).map(
                ({ lineId }) => lineId,
            ),
        );
        const missing = lines.filter(
            ({ lineId, openPieces }) => openPieces > 0 && !held.has(lineId),
        );
        const items = await readStockItems(
            container,
            missing.map(({ variantId }) => variantId),
        );
        const wanted = missing.flatMap(({ lineId, openPieces, variantId }) => {
            const item = items.get(variantId);
            return item === undefined
                ? []
                : [{ item, lineId, pieces: openPieces }];
        });
        const places = wanted.map(({ item }) => item);
        const { changes, made } = await underStockLock(
            container,
            places,
            async () => {
                const free = await readFreePieces(container, places);
                const taken = wanted.map(({ item, pieces }) =>
                    takePieces(free, item, pieces, allowBackorder),
                );
                const rows =
                    wanted.length === 0
                        ? []
                        : await container
                              .resolve(Modules.INVENTORY)
                              .createReservationItems(
                                  wanted.map(({ item, lineId, pieces }) => ({
                                      allow_backorder:
                                          allowBackorder ||
                                          item.allowBackorder,
                                      inventory_item_id: item.itemId,
                                      line_item_id: lineId,
                                      location_id: item.locationId,
                                      quantity: pieces,
                                  })),
                              );
                return { changes: taken, made: idsOf(rows) };
            },
        );
        return new StepResponse(changes, { made, places });
    },
    async (taken, { container }) => {
        if (taken === undefined || taken.made.length === 0) {
            return;
        }
        await underStockLock(container, taken.places, () =>
            container
                .resolve(Modules.INVENTORY)
                .deleteReservationItems(taken.made),
        );
    },
);

export function holdDishStock(
    input: HoldDishStock | WorkflowData<HoldDishStock>,
): WorkflowData<StockChange[]> {
    const changes = holdDishStockStep(input);
    reportStock({ changes, orderId: input.orderId }).config({
        name: 'report-dish-stock',
    });
    return changes;
}

const readTakenDishStockStep = createStep(
    'read-taken-dish-stock',
    async ({ orderId }: DishStockOfOrder, { container }) => {
        const lines = await readDishLines(container, orderId);
        const own = await readReservations(container, lines);
        if (own.length === 0) {
            return new StepResponse<StockChange[]>([]);
        }
        const items = await readStockItems(
            container,
            lines.map(({ variantId }) => variantId),
        );
        const variantOf = new Map(
            lines.map(({ lineId, variantId }) => [lineId, variantId]),
        );
        const { data } = await container
            .resolve(ContainerRegistrationKeys.QUERY)
            .graph({
                entity: 'reservation',
                fields: ['id', 'inventory_item_id', 'location_id', 'quantity'],
                filters: {
                    inventory_item_id: [
                        ...new Set(own.map(({ itemId }) => itemId)),
                    ],
                },
            });
        const all = LaterReservations.parse(data);
        const free = await readFreePieces(container, own);
        const changes = own.flatMap((reservation) => {
            const item = items.get(variantOf.get(reservation.lineId) ?? '');
            if (item === undefined) {
                return [];
            }
            const takenLater = all
                .filter(
                    (other) =>
                        other.inventory_item_id === reservation.itemId &&
                        other.location_id === reservation.locationId &&
                        other.id > reservation.id,
                )
                .reduce((sum, { quantity }) => sum + quantity, 0);
            const after = freePiecesAt(free, reservation) + takenLater;
            return [
                {
                    after,
                    before: after + reservation.pieces,
                    dishId: item.dishId,
                    lowAt: item.lowAt,
                    name: item.name,
                    variantId: item.variantId,
                },
            ];
        });
        return new StepResponse<StockChange[]>(changes);
    },
);

export function reportDishStock(
    input: DishStockOfOrder | WorkflowData<DishStockOfOrder>,
): void {
    const changes = readTakenDishStockStep(input);
    reportStock({ changes, orderId: input.orderId }).config({
        name: 'report-taken-dish-stock',
    });
}

export const freeDishStock = createStep(
    'free-dish-stock',
    async ({ orderId }: DishStockOfOrder, { container }) => {
        const lines = await readDishLines(container, orderId);
        const reservations = await readReservations(container, lines);
        const givenBack = await readGivenBack(
            container,
            lines.map(({ lineId }) => lineId),
        );
        const rows = [...reservations, ...givenBack];
        if (rows.length > 0) {
            await underStockLock(container, rows, async () => {
                await adjustStock(container, givenBack, -1);
                await container
                    .resolve(Modules.INVENTORY)
                    .softDeleteReservationItems(idsOf(rows));
            });
        }
        return new StepResponse<string[], FreedDishStock>(
            reservations.map(({ lineId }) => lineId),
            { givenBack, reservations },
        );
    },
    async (freed, { container }) => {
        const rows = [
            ...(freed?.reservations ?? []),
            ...(freed?.givenBack ?? []),
        ];
        if (rows.length === 0) {
            return;
        }
        await underStockLock(container, rows, async () => {
            await container
                .resolve(Modules.INVENTORY)
                .restoreReservationItems(idsOf(rows));
            await adjustStock(container, freed?.givenBack ?? [], 1);
        });
    },
);

export function dishPiecesToGiveBack(
    asked: number,
    used: number,
    givenBefore: number,
): number {
    return Math.max(0, Math.min(asked, used - givenBefore));
}

export const giveBackDishStock = createStep(
    'give-back-dish-stock',
    async ({ key, lines, orderId }: GiveBackDishStock, { container }) => {
        const used = await readUsedPieces(container, orderId);
        const before = await readGivenBack(
            container,
            lines.map(({ lineId }) => lineId),
        );
        const wanted = lines.flatMap(({ lineId, pieces }) => {
            const usedHere = used.find((row) => row.lineId === lineId);
            const externalId = givenBackId(lineId, key);
            if (
                usedHere === undefined ||
                before.some((row) => row.externalId === externalId)
            ) {
                return [];
            }
            const back = dishPiecesToGiveBack(
                pieces,
                usedHere.pieces,
                before
                    .filter((row) => row.lineId === lineId)
                    .reduce((sum, row) => sum + row.pieces, 0),
            );
            return back === 0
                ? []
                : [{ ...usedHere, externalId, pieces: back }];
        });
        if (wanted.length === 0) {
            return new StepResponse<string[], GivenBackRow[]>([], []);
        }
        const made = await underStockLock(container, wanted, async () => {
            const inventory = container.resolve(Modules.INVENTORY);
            const rows = await inventory.createReservationItems(
                wanted.map((row) => ({
                    allow_backorder: true,
                    external_id: row.externalId,
                    inventory_item_id: row.itemId,
                    location_id: row.locationId,
                    metadata: { lineId: row.lineId, pieces: row.pieces },
                    quantity: 0,
                })),
            );
            try {
                await adjustStock(container, wanted, 1);
            } catch (error) {
                await inventory.deleteReservationItems(idsOf(rows));
                throw error;
            }
            return idsOf(rows);
        });
        return new StepResponse(
            wanted.map(({ lineId }) => lineId),
            wanted.map((row, index) => ({ ...row, id: made[index] ?? '' })),
        );
    },
    async (given, { container }) => {
        if (given === undefined || given.length === 0) {
            return;
        }
        await underStockLock(container, given, async () => {
            await adjustStock(container, given, -1);
            await container
                .resolve(Modules.INVENTORY)
                .deleteReservationItems(idsOf(given));
        });
    },
);
