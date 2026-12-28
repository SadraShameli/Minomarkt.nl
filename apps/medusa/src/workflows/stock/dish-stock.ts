import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { z } from 'zod';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { StockBack } from '~/modules/payments/stock-back';

import { giveBackChoiceStock } from './choice-stock';
import { reportStock } from './report-stock';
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
} from './stock-levels';

export interface DishStockOfOrder {
    readonly orderId: string;
}

export interface HoldDishStock extends DishStockOfOrder {
    readonly allowBackorder: boolean;
}

type LinePieces = StockBack['dishes'][number];

export interface RefundedStock extends DishStockOfOrder {
    readonly refundId: string;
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

interface Reservation extends StockPlace {
    readonly id: string;
    readonly lineId: string;
    readonly pieces: number;
}

interface GivenBack {
    readonly back: readonly UsedPieces[];
    readonly refundId: string;
    readonly stock: StockBack;
}

interface DishMove {
    readonly extra: number;
    readonly held: Reservation | undefined;
    readonly item: StockItem | undefined;
    readonly lineId: string;
    readonly pieces: number;
    readonly place: StockPlace;
}

interface MovedDishStock {
    readonly changed: Reservation[];
    readonly freed: Reservation[];
    readonly made: string[];
    readonly places: readonly StockPlace[];
}

const MARK_GIVEN_BACK = `
    update "refund_record" set
        "stock_back" = ?::jsonb,
        "stock_back_at" = case when ?::boolean then now() end,
        "updated_at" = now()
    where "id" = ?`;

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
    z
        .object({
            canceled_at: z.unknown(),
            location_id: z.string(),
            items: z.array(
                z.object({
                    inventory_item_id: z.string().nullable(),
                    line_item_id: z.string().nullable(),
                    quantity: z.coerce.number(),
                }),
            ),
        })
        .nullish(),
);

const OrdersWithFulfillments = z.array(
    z.object({ fulfillments: Fulfillments.nullish() }),
);

const LaterReservations = z.array(
    z.object({
        id: z.string(),
        inventory_item_id: z.string(),
        location_id: z.string(),
        quantity: z.coerce.number(),
    }),
);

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
    orderId: string,
): Promise<LinePieces[]> {
    const refunds = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords(
            { order_id: orderId, stock_back_at: { $ne: null } },
            { select: ['id', 'stock_back'] },
        );
    return refunds.flatMap(({ stock_back }) =>
        stock_back === null ? [] : StockBack.parse(stock_back).dishes,
    );
}

async function readStockToGiveBack(
    scope: MedusaContainer,
    refundId: string,
): Promise<StockBack | null> {
    const [refund] = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords(
            { id: refundId, stock_back_at: null },
            { select: ['id', 'stock_back'], take: 1 },
        );
    return StockBack.nullable().parse(refund?.stock_back ?? null);
}

function piecesOf(rows: readonly LinePieces[], lineId: string): number {
    return rows
        .filter((row) => row.lineId === lineId)
        .reduce((sum, { pieces }) => sum + pieces, 0);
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
        .filter((one) => one != null)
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

async function holdReturned(
    scope: MedusaContainer,
    rows: readonly Reservation[],
): Promise<void> {
    if (rows.length === 0) {
        return;
    }
    await underStockLock(scope, rows, () =>
        withAdjustedStock(scope, rows, (inventory, context) =>
            inventory.restoreReservationItems(idsOf(rows), undefined, context),
        ),
    );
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
        const place = held ?? item;
        return place === undefined ||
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
                      place,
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
    if (changed.length > 0) {
        await inventory.updateReservationItems(
            changed.map(({ id, pieces }) => ({
                allow_backorder: true,
                id,
                quantity: pieces,
            })),
        );
    }
}

async function saveMoves(
    scope: MedusaContainer,
    moves: readonly DishMove[],
    moved: MovedDishStock,
): Promise<void> {
    const inventory = scope.resolve(Modules.INVENTORY);
    const freed = moves.flatMap(({ held, pieces }) =>
        held !== undefined && pieces === 0 ? [held] : [],
    );
    const changed = moves.flatMap(({ held, pieces }) =>
        held !== undefined && pieces > 0 ? [{ held, pieces }] : [],
    );
    const added = moves.filter(
        ({ held, pieces }) => held === undefined && pieces > 0,
    );
    if (freed.length > 0) {
        await inventory.softDeleteReservationItems(idsOf(freed));
        moved.freed.push(...freed);
    }
    if (changed.length > 0) {
        await inventory.updateReservationItems(
            changed.map(({ held, pieces }) => ({
                allow_backorder: true,
                id: held.id,
                quantity: pieces,
            })),
        );
        moved.changed.push(...changed.map(({ held }) => held));
    }
    if (added.length > 0) {
        const made = await inventory.createReservationItems(
            added.map(({ lineId, pieces, place }) => ({
                allow_backorder: true,
                inventory_item_id: place.itemId,
                line_item_id: lineId,
                location_id: place.locationId,
                quantity: pieces,
            })),
        );
        moved.made.push(...idsOf(made));
    }
}

const moveDishStockStep = createStep(
    'move-dish-stock',
    async (input: MoveDishStock, { container }) => {
        const moves = await planMoves(container, input);
        const places = moves.map(({ place }) => place);
        const moved: MovedDishStock = {
            changed: [],
            freed: [],
            made: [],
            places,
        };
        const changes = await underStockLock(container, places, async () => {
            const free = await readFreePieces(container, places);
            const taken = [
                ...Map.groupBy(moves, ({ place }) => place.itemId).values(),
            ].flatMap((ofItem) => {
                const extra = ofItem.reduce((sum, move) => sum + move.extra, 0);
                const item = ofItem.find((move) => move.item)?.item;
                return item === undefined || extra <= 0
                    ? []
                    : [takePieces(free, item, extra, input.allowBackorder)];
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
        if (held.length > 0) {
            await underStockLock(container, held, () =>
                withAdjustedStock(
                    container,
                    takenOff(held),
                    (inventory, context) =>
                        inventory.softDeleteReservationItems(
                            idsOf(held),
                            undefined,
                            context,
                        ),
                ),
            );
        }
        return new StepResponse(held.length, held);
    },
    async (used, { container }) => {
        await holdReturned(container, used ?? []);
    },
);

export const returnDishStock = createStep(
    'return-dish-stock',
    async ({ orderId }: DishStockOfOrder, { container }) => {
        const used = await readUsedPieces(container, orderId);
        if (used.length === 0) {
            return new StepResponse<number, Reservation[]>(0, []);
        }
        const [held, levels] = await Promise.all([
            readReservations(container, used),
            container.resolve(Modules.INVENTORY).listInventoryLevels({
                inventory_item_id: used.map(({ itemId }) => itemId),
            }),
        ]);
        const back = used.filter(
            ({ itemId, lineId, locationId }) =>
                held.every((row) => row.lineId !== lineId) &&
                levels.some(
                    (level) =>
                        level.inventory_item_id === itemId &&
                        level.location_id === locationId,
                ),
        );
        if (back.length === 0) {
            return new StepResponse<number, Reservation[]>(0, []);
        }
        const made = await underStockLock(container, back, () =>
            withAdjustedStock(container, back, (inventory, context) =>
                inventory.createReservationItems(
                    back.map((row) => ({
                        allow_backorder: true,
                        inventory_item_id: row.itemId,
                        line_item_id: row.lineId,
                        location_id: row.locationId,
                        quantity: row.pieces,
                    })),
                    context,
                ),
            ),
        );
        const ids = idsOf(made);
        return new StepResponse(
            back.length,
            back.map((row, place) => ({ ...row, id: ids[place] ?? '' })),
        );
    },
    async (back, { container }) => {
        if (!back || back.length === 0) {
            return;
        }
        await underStockLock(container, back, () =>
            withAdjustedStock(container, takenOff(back), (inventory, context) =>
                inventory.deleteReservationItems(idsOf(back), context),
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
        const [reservations, givenBack] = await Promise.all([
            readReservations(
                container,
                await readDishLines(container, orderId),
            ),
            readGivenBack(container, orderId),
        ]);
        const returned = reservations.map((row) => ({
            ...row,
            pieces: piecesOf(givenBack, row.lineId),
        }));
        if (reservations.length > 0) {
            await underStockLock(container, reservations, () =>
                withAdjustedStock(
                    container,
                    takenOff(returned),
                    (inventory, context) =>
                        inventory.softDeleteReservationItems(
                            idsOf(reservations),
                            undefined,
                            context,
                        ),
                ),
            );
        }
        return new StepResponse<string[], Reservation[]>(
            reservations.map(({ lineId }) => lineId),
            returned,
        );
    },
    async (returned, { container }) => {
        await holdReturned(container, returned ?? []);
    },
);

function moveGivenBack(
    scope: MedusaContainer,
    { back, refundId, stock }: GivenBack,
    isDone: boolean,
): Promise<void> {
    return underStockLock(scope, back, () =>
        withAdjustedStock(
            scope,
            back,
            async (_inventory, _context, manager) => {
                await manager.execute(MARK_GIVEN_BACK, [
                    JSON.stringify(stock),
                    isDone,
                    refundId,
                ]);
            },
        ),
    );
}

const giveBackDishStock = createStep(
    'give-back-dish-stock',
    async ({ orderId, refundId }: RefundedStock, { container }) => {
        const [used, before, stock] = await Promise.all([
            readUsedPieces(container, orderId),
            readGivenBack(container, orderId),
            readStockToGiveBack(container, refundId),
        ]);
        if (stock === null) {
            return new StepResponse<number, GivenBack | null>(0, null);
        }
        const back = stock.dishes.flatMap(({ lineId, pieces }) => {
            const usedHere = used.find((row) => row.lineId === lineId);
            const left = (usedHere?.pieces ?? 0) - piecesOf(before, lineId);
            return usedHere === undefined || left <= 0
                ? []
                : [{ ...usedHere, pieces: Math.min(pieces, left) }];
        });
        const dishes = back.map(({ lineId, pieces }) => ({ lineId, pieces }));
        await moveGivenBack(
            container,
            { back, refundId, stock: { ...stock, dishes } },
            true,
        );
        return new StepResponse<number, GivenBack | null>(back.length, {
            back,
            refundId,
            stock,
        });
    },
    async (given, { container }) => {
        if (given) {
            await moveGivenBack(
                container,
                { ...given, back: takenOff(given.back) },
                false,
            );
        }
    },
);

const readChoicesToGiveBack = createStep(
    'read-choices-to-give-back',
    async ({ refundId }: RefundedStock, { container }) => {
        const stock = await readStockToGiveBack(container, refundId);
        return new StepResponse(stock?.choices ?? []);
    },
);

export function giveBackStock(
    input: RefundedStock | WorkflowData<RefundedStock>,
): void {
    giveBackChoiceStock({
        key: input.refundId,
        lines: readChoicesToGiveBack(input),
    });
    giveBackDishStock(input);
}
