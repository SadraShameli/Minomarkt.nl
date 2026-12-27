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
    type StockItem,
    type StockPlace,
    takePieces,
    underStockLock,
    withAdjustedStock,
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

export interface DishPieces {
    readonly lineId: string;
    readonly pieces: number;
    readonly variantId: string;
}

export interface MoveDishStock extends DishStockOfOrder {
    readonly allowBackorder: boolean;
    readonly before: readonly DishPieces[];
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

interface DishMove {
    readonly extra: number;
    readonly held: Reservation | undefined;
    readonly item: StockItem;
    readonly lineId: string;
    readonly pieces: number;
}

interface MovedDishStock {
    readonly changed: Reservation[];
    readonly freed: Reservation[];
    readonly made: string[];
    readonly places: readonly StockPlace[];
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

const OrdersWithLines = z.array(z.object({ items: DishLines.nullish() }));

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

const OrdersWithFulfillments = z.array(
    z.object({ fulfillments: Fulfillments.nullish() }),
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
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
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
    const [order] = OrdersWithLines.parse(data);
    return (order?.items ?? []).flatMap((line) =>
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

export async function readReservations(
    scope: MedusaContainer,
    lines: readonly Pick<DishLine, 'lineId'>[],
): Promise<Reservation[]> {
    if (lines.length === 0) {
        return [];
    }
    const rows = await scope.resolve(Modules.INVENTORY).listReservationItems({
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

export async function readGivenBack(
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

export async function readUsedPieces(
    scope: MedusaContainer,
    orderId: string,
): Promise<UsedPieces[]> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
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
    const [order] = OrdersWithFulfillments.parse(data);
    return (order?.fulfillments ?? [])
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

function takenOff(rows: readonly UsedPieces[]): UsedPieces[] {
    return rows.map((row) => ({ ...row, pieces: -row.pieces }));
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
                                          allowBackorder || item.allowBackorder,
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

async function planMoves(
    scope: MedusaContainer,
    { before, orderId }: MoveDishStock,
): Promise<DishMove[]> {
    const now = (await readDishLines(scope, orderId)).map(
        ({ lineId, openPieces, variantId }): DishPieces => ({
            lineId,
            pieces: openPieces,
            variantId,
        }),
    );
    const lines = new Map(
        [...before, ...now].map((line) => [line.lineId, line]),
    );
    const piecesIn = (from: readonly DishPieces[], id: string): number =>
        from.find(({ lineId }) => lineId === id)?.pieces ?? 0;
    const [items, reservations] = await Promise.all([
        readStockItems(
            scope,
            [...lines.values()].map(({ variantId }) => variantId),
        ),
        readReservations(scope, [...lines.values()]),
    ]);
    return [...lines.values()].flatMap(({ lineId, variantId }) => {
        const item = items.get(variantId);
        const pieces = piecesIn(now, lineId);
        const present = piecesIn(before, lineId);
        const held = reservations.find((row) => row.lineId === lineId);
        return item === undefined ||
            pieces === present ||
            pieces === (held?.pieces ?? 0)
            ? []
            : [
                  {
                      extra: pieces - (held?.pieces ?? present),
                      held,
                      item,
                      lineId,
                      pieces,
                  },
              ];
    });
}

async function putMovesBack(
    scope: MedusaContainer,
    { changed, freed, made }: MovedDishStock,
): Promise<void> {
    const inventory = scope.resolve(Modules.INVENTORY);
    if (made.length > 0) {
        await inventory.deleteReservationItems([...made]);
    }
    if (freed.length > 0) {
        await inventory.restoreReservationItems(idsOf(freed));
    }
    for (const { id, pieces } of changed) {
        await inventory.updateReservationItems({
            allow_backorder: true,
            id,
            quantity: pieces,
        });
    }
}

async function saveMoves(
    scope: MedusaContainer,
    moves: readonly DishMove[],
    moved: MovedDishStock,
): Promise<void> {
    const inventory = scope.resolve(Modules.INVENTORY);
    for (const { held, item, lineId, pieces } of moves) {
        if (held === undefined) {
            if (pieces > 0) {
                const { id } = await inventory.createReservationItems({
                    allow_backorder: true,
                    inventory_item_id: item.itemId,
                    line_item_id: lineId,
                    location_id: item.locationId,
                    quantity: pieces,
                });
                moved.made.push(id);
            }
        } else if (pieces === 0) {
            await inventory.softDeleteReservationItems([held.id]);
            moved.freed.push(held);
        } else {
            await inventory.updateReservationItems({
                allow_backorder: true,
                id: held.id,
                quantity: pieces,
            });
            moved.changed.push(held);
        }
    }
}

const moveDishStockStep = createStep(
    'move-dish-stock',
    async (input: MoveDishStock, { container }) => {
        const moves = await planMoves(container, input);
        const places = moves.map(({ item }) => item);
        const moved: MovedDishStock = {
            changed: [],
            freed: [],
            made: [],
            places,
        };
        const changes = await underStockLock(container, places, async () => {
            const free = await readFreePieces(container, places);
            const taken = [
                ...Map.groupBy(moves, ({ item }) => item.itemId).values(),
            ].flatMap((ofItem) => {
                const extra = ofItem.reduce((sum, move) => sum + move.extra, 0);
                const [first] = ofItem;
                return first === undefined || extra <= 0
                    ? []
                    : [
                          takePieces(
                              free,
                              first.item,
                              extra,
                              input.allowBackorder,
                          ),
                      ];
            });
            try {
                await saveMoves(container, moves, moved);
            } catch (error) {
                await putMovesBack(container, moved);
                throw error;
            }
            return taken;
        });
        return new StepResponse(changes, moved);
    },
    async (moved, { container }) => {
        if (moved) {
            await underStockLock(container, moved.places, () =>
                putMovesBack(container, moved),
            );
        }
    },
);

export function moveDishStock(
    input: MoveDishStock | WorkflowData<MoveDishStock>,
): void {
    const changes = moveDishStockStep(input);
    reportStock({ changes, orderId: input.orderId }).config({
        name: 'report-moved-dish-stock',
    });
}

export const useDishStock = createStep(
    'use-dish-stock',
    async ({ orderId }: DishStockOfOrder, { container }) => {
        const held = await readReservations(
            container,
            await readDishLines(container, orderId),
        );
        await underStockLock(container, held, () =>
            withAdjustedStock(container, takenOff(held), (inventory, context) =>
                inventory.softDeleteReservationItems(
                    idsOf(held),
                    undefined,
                    context,
                ),
            ),
        );
        return new StepResponse(held.length, held);
    },
    async (used, { container }) => {
        if (!used || used.length === 0) {
            return;
        }
        await underStockLock(container, used, () =>
            withAdjustedStock(container, used, (inventory, context) =>
                inventory.restoreReservationItems(
                    idsOf(used),
                    undefined,
                    context,
                ),
            ),
        );
    },
);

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
        const [reservations, givenBack] = await Promise.all([
            readReservations(container, lines),
            readGivenBack(
                container,
                lines.map(({ lineId }) => lineId),
            ),
        ]);
        const rows = [...reservations, ...givenBack];
        if (rows.length > 0) {
            await underStockLock(container, rows, () =>
                withAdjustedStock(
                    container,
                    takenOff(givenBack),
                    (inventory, context) =>
                        inventory.softDeleteReservationItems(
                            idsOf(rows),
                            undefined,
                            context,
                        ),
                ),
            );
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
        await underStockLock(container, rows, () =>
            withAdjustedStock(
                container,
                freed?.givenBack ?? [],
                (inventory, context) =>
                    inventory.restoreReservationItems(
                        idsOf(rows),
                        undefined,
                        context,
                    ),
            ),
        );
    },
);

function dishPiecesToGiveBack(
    asked: number,
    used: number,
    givenBefore: number,
): number {
    return Math.max(0, Math.min(asked, used - givenBefore));
}

export const giveBackDishStock = createStep(
    'give-back-dish-stock',
    async ({ key, lines, orderId }: GiveBackDishStock, { container }) => {
        const [used, before] = await Promise.all([
            readUsedPieces(container, orderId),
            readGivenBack(
                container,
                lines.map(({ lineId }) => lineId),
            ),
        ]);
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
        const rows = await underStockLock(container, wanted, () =>
            withAdjustedStock(container, wanted, (inventory, context) =>
                inventory.createReservationItems(
                    wanted.map((row) => ({
                        allow_backorder: true,
                        external_id: row.externalId,
                        inventory_item_id: row.itemId,
                        location_id: row.locationId,
                        metadata: { lineId: row.lineId, pieces: row.pieces },
                        quantity: 0,
                    })),
                    context,
                ),
            ),
        );
        const made = idsOf(rows);
        return new StepResponse(
            wanted.map(({ lineId }) => lineId),
            wanted.map((row, index) => ({ ...row, id: made[index] ?? '' })),
        );
    },
    async (given, { container }) => {
        if (given === undefined || given.length === 0) {
            return;
        }
        await underStockLock(container, given, () =>
            withAdjustedStock(
                container,
                takenOff(given),
                (inventory, context) =>
                    inventory.deleteReservationItems(idsOf(given), context),
            ),
        );
    },
);
