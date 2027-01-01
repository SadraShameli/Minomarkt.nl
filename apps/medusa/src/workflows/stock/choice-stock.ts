import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    StepResponse,
    type WorkflowData,
} from '@medusajs/framework/workflows-sdk';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { z } from 'zod';

import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';

import { reportStock } from './report-stock';
import {
    addFreePieces,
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

export interface StockLine {
    readonly choiceIds: readonly string[];
    readonly dishId: string;
    readonly lineId: string;
    readonly pieces: number;
}

export interface HoldChoiceStock {
    readonly allowBackorder: boolean;
    readonly lines: readonly StockLine[] | null;
    readonly orderId: string;
}

export interface OrderStock {
    readonly orderId: string;
}

export interface GiveBackChoiceStock {
    readonly key: string;
    readonly lines: readonly {
        readonly choiceId: string;
        readonly lineId: string;
        readonly pieces: number;
    }[];
}

const GivenBack = z.object({ key: z.string(), pieces: z.number() });

const ChoiceReservations = z.array(
    z.object({
        id: z.string(),
        external_id: z.string(),
        inventory_item_id: z.string(),
        location_id: z.string(),
        quantity: z.coerce.number(),
        metadata: z.object({
            used: z.number(),
            givenBack: z.array(GivenBack),
        }),
    }),
);

const OrderLines = z.array(
    z.object({
        id: z.string(),
        product_id: z.string().nullable(),
        quantity: z.coerce.number(),
        metadata: z.object({ choices: OrderedChoices.optional() }).nullable(),
    }),
);

const OrderWithLines = z.object({ items: OrderLines.nullish() });
const OrdersWithLines = z.array(OrderWithLines);
const NamedOrdersWithLines = z.array(OrderWithLines.extend({ id: z.string() }));

const LINE_FIELDS = [
    'items.id',
    'items.metadata',
    'items.product_id',
    'items.quantity',
];

export interface ChoiceHold extends StockPlace {
    readonly externalId: string;
    readonly givenBack: readonly z.infer<typeof GivenBack>[];
    readonly held: number;
    readonly used: number;
}

interface StoredHold extends ChoiceHold {
    readonly id: string;
}

export interface WantedChoice {
    readonly choiceId: string;
    readonly externalId: string;
    readonly line: StockLine;
}

interface HoldChange {
    readonly current: ChoiceHold;
    readonly target: ChoiceHold;
}

interface PlannedHold extends HoldChange {
    readonly item: StockItem | undefined;
}

export function choiceReservationId(lineId: string, choiceId: string): string {
    return `${lineId}:${choiceId}`;
}

export function givenBackPieces({ givenBack }: ChoiceHold): number {
    return givenBack.reduce((sum, { pieces }) => sum + pieces, 0);
}

function holdPieces(hold: ChoiceHold, pieces: number): ChoiceHold {
    const open = pieces - hold.used - givenBackPieces(hold);
    return { ...hold, held: Math.max(0, open) };
}

function spendHeldPieces(hold: ChoiceHold): ChoiceHold {
    return { ...hold, held: 0, used: hold.used + hold.held };
}

function freeAllPieces(hold: ChoiceHold): ChoiceHold {
    return { ...hold, held: 0, used: 0 };
}

function giveBackPieces(
    hold: ChoiceHold,
    key: string,
    pieces: number,
): ChoiceHold {
    const back = Math.min(pieces, hold.used);
    if (back <= 0 || hold.givenBack.some((given) => given.key === key)) {
        return hold;
    }
    return {
        ...hold,
        givenBack: [...hold.givenBack, { key, pieces: back }],
        used: hold.used - back,
    };
}

function stockLinesOf({ items }: z.infer<typeof OrderWithLines>): StockLine[] {
    return (items ?? []).flatMap((line) =>
        line.product_id === null
            ? []
            : [
                  {
                      choiceIds: (line.metadata?.choices ?? []).flatMap(
                          ({ choiceId }) =>
                              choiceId === null ? [] : [choiceId],
                      ),
                      dishId: line.product_id,
                      lineId: line.id,
                      pieces: line.quantity,
                  },
              ],
    );
}

export async function readStockLines(
    scope: MedusaContainer,
    orderId: string,
): Promise<StockLine[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            { entity: 'order', fields: LINE_FIELDS, filters: { id: orderId } },
            { throwIfKeyNotFound: true },
        );
    const [order] = OrdersWithLines.parse(data);
    return order === undefined ? [] : stockLinesOf(order);
}

export async function readStockLinesOfOrders(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<Map<string, StockLine[]>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id', ...LINE_FIELDS],
            filters: { id: orderIds },
        });
    return new Map(
        NamedOrdersWithLines.parse(data).map((order) => [
            order.id,
            stockLinesOf(order),
        ]),
    );
}

export function wantedChoices(lines: readonly StockLine[]): WantedChoice[] {
    return lines.flatMap((line) =>
        line.pieces > 0
            ? [...new Set(line.choiceIds)].map((choiceId) => ({
                  choiceId,
                  externalId: choiceReservationId(line.lineId, choiceId),
                  line,
              }))
            : [],
    );
}

export async function readEveryHold(
    scope: MedusaContainer,
    lineIds: readonly string[],
): Promise<StoredHold[]> {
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
                'quantity',
            ],
            filters: {
                $or: lineIds.map((lineId) => ({
                    external_id: { $like: choiceReservationId(lineId, '%') },
                })),
            },
        });
    return ChoiceReservations.parse(data).map((row) => ({
        externalId: row.external_id,
        givenBack: row.metadata.givenBack,
        held: row.quantity,
        id: row.id,
        itemId: row.inventory_item_id,
        locationId: row.location_id,
        used: row.metadata.used,
    }));
}

async function readHolds(
    scope: MedusaContainer,
    lineIds: readonly string[],
): Promise<Map<string, StoredHold>> {
    const holds = await readEveryHold(scope, lineIds);
    return new Map(holds.map((hold) => [hold.externalId, hold]));
}

export async function readHoldsOfOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<Map<string, StoredHold>> {
    const lines = await readStockLines(scope, orderId);
    return readHolds(
        scope,
        lines.map(({ lineId }) => lineId),
    );
}

function isEmptyHold({ givenBack, held, used }: ChoiceHold): boolean {
    return held === 0 && used === 0 && givenBack.length === 0;
}

async function saveHolds(
    scope: MedusaContainer,
    stored: ReadonlyMap<string, StoredHold>,
    targets: readonly ChoiceHold[],
): Promise<void> {
    const holds = targets.map((target) => ({
        content: {
            allow_backorder: true,
            metadata: { givenBack: target.givenBack, used: target.used },
            quantity: target.held,
        },
        known: stored.get(target.externalId),
        target,
    }));
    const gone = holds.flatMap(({ known, target }) =>
        known !== undefined && isEmptyHold(target) ? [known.id] : [],
    );
    const changed = holds.flatMap(({ content, known, target }) =>
        known === undefined || isEmptyHold(target)
            ? []
            : [{ ...content, id: known.id }],
    );
    const added = holds.flatMap(({ content, known, target }) =>
        known !== undefined || isEmptyHold(target)
            ? []
            : [
                  {
                      ...content,
                      external_id: target.externalId,
                      inventory_item_id: target.itemId,
                      location_id: target.locationId,
                  },
              ],
    );
    await withAdjustedStock(
        scope,
        holds.map(({ known, target }) => ({
            ...target,
            pieces: (known?.used ?? 0) - target.used,
        })),
        async (inventory, context) => {
            if (gone.length > 0) {
                await inventory.softDeleteReservationItems(
                    gone,
                    undefined,
                    context,
                );
            }
            if (changed.length > 0) {
                await inventory.updateReservationItems(changed, context);
            }
            if (added.length > 0) {
                await inventory.createReservationItems(added, context);
            }
        },
    );
}

function isSameHold(one: ChoiceHold, other: ChoiceHold): boolean {
    return (
        one.held === other.held &&
        one.used === other.used &&
        one.givenBack.length === other.givenBack.length
    );
}

export function lineIdOf({ externalId }: ChoiceHold): string {
    return externalId.slice(0, externalId.indexOf(':'));
}

async function restoreHolds(
    scope: MedusaContainer,
    previous: readonly ChoiceHold[],
): Promise<void> {
    const stored = await readHolds(scope, [...new Set(previous.map(lineIdOf))]);
    await saveHolds(scope, stored, previous);
}

async function putHoldsBack(
    scope: MedusaContainer,
    previous: readonly ChoiceHold[],
): Promise<void> {
    await underStockLock(scope, previous, () => restoreHolds(scope, previous));
}

async function changeHolds(
    scope: MedusaContainer,
    stored: ReadonlyMap<string, StoredHold>,
    change: (hold: StoredHold) => ChoiceHold,
): Promise<ChoiceHold[]> {
    const changed = [...stored.values()]
        .map((current) => ({ current, target: change(current) }))
        .filter(({ current, target }) => !isSameHold(current, target));
    const previous = changed.map(({ current }) => current);
    await underStockLock(scope, previous, () =>
        saveHolds(
            scope,
            stored,
            changed.map(({ target }) => target),
        ),
    );
    return previous;
}

export async function readChoiceItems(
    scope: MedusaContainer,
    wanted: readonly WantedChoice[],
): Promise<Map<string, StockItem>> {
    if (wanted.length === 0) {
        return new Map();
    }
    const service = scope.resolve<ChoicesService>(CHOICES_MODULE);
    const choiceIds = [...new Set(wanted.map(({ choiceId }) => choiceId))];
    const [choices, ownOfDishes] = await Promise.all([
        service.listChoices({ id: choiceIds }),
        service.listDishChoices({
            choice_id: choiceIds,
            product_id: [...new Set(wanted.map(({ line }) => line.dishId))],
        }),
    ]);
    const chosen = wanted.flatMap(({ choiceId, externalId, line }) => {
        const choice = choices.find(({ id }) => id === choiceId);
        const own = ownOfDishes.find(
            (dishChoice) =>
                dishChoice.choice_id === choiceId &&
                dishChoice.product_id === line.dishId,
        );
        return choice === undefined
            ? []
            : [
                  {
                      dishId: line.dishId,
                      externalId,
                      id: choiceId,
                      name: own?.label ?? choice.label,
                      variantId: own?.variant_id ?? choice.variant_id,
                  },
              ];
    });
    const items = await readStockItems(
        scope,
        chosen.map(({ variantId }) => variantId),
    );
    return new Map(
        chosen.flatMap(({ dishId, externalId, id, name, variantId }) => {
            const item = items.get(variantId);
            return item === undefined
                ? []
                : [[externalId, { ...item, dishId, id, lowAt: null, name }]];
        }),
    );
}

function planHolds(
    wanted: readonly WantedChoice[],
    stored: ReadonlyMap<string, StoredHold>,
    items: ReadonlyMap<string, StockItem>,
): PlannedHold[] {
    const pieces = new Map(
        wanted.map(({ externalId, line }) => [externalId, line.pieces]),
    );
    const kept = [...stored.values()].map((current) => ({
        current,
        item: items.get(current.externalId),
        target: holdPieces(current, pieces.get(current.externalId) ?? 0),
    }));
    const added = wanted.flatMap(({ externalId, line }) => {
        const item = items.get(externalId);
        if (item === undefined || stored.has(externalId)) {
            return [];
        }
        const current: ChoiceHold = {
            externalId,
            givenBack: [],
            held: 0,
            itemId: item.itemId,
            locationId: item.locationId,
            used: 0,
        };
        return [{ current, item, target: holdPieces(current, line.pieces) }];
    });
    return [...kept, ...added].filter(
        ({ current, target }) => !isSameHold(current, target),
    );
}

const holdChoiceStockStep = createStep(
    'hold-choice-stock',
    async (
        { allowBackorder, lines, orderId }: HoldChoiceStock,
        { container },
    ) => {
        const present = await readStockLines(container, orderId);
        const wanted = wantedChoices(lines ?? present);
        const [stored, items] = await Promise.all([
            readHolds(container, [
                ...new Set(
                    [...present, ...(lines ?? [])].map(({ lineId }) => lineId),
                ),
            ]),
            readChoiceItems(container, wanted),
        ]);
        const planned = planHolds(wanted, stored, items);
        const previous = planned.map(({ current }) => current);
        const changes = await underStockLock(container, previous, async () => {
            const free = await readFreePieces(container, previous);
            const freeBefore = new Map(free);
            const taken: StockChange[] = [];
            for (const { current, target } of planned) {
                if (target.held < current.held) {
                    addFreePieces(free, current, current.held - target.held);
                }
            }
            for (const { current, item, target } of planned) {
                const extra = target.held - current.held;
                if (extra > 0 && item !== undefined) {
                    taken.push(
                        takePieces(
                            free,
                            {
                                ...item,
                                itemId: current.itemId,
                                locationId: current.locationId,
                            },
                            extra,
                            allowBackorder,
                            Math.max(0, -freePiecesAt(freeBefore, current)),
                        ),
                    );
                }
            }
            await saveHolds(
                container,
                stored,
                planned.map(({ target }) => target),
            );
            return taken;
        });
        return new StepResponse(changes, previous);
    },
    async (previous, { container }) => {
        await putHoldsBack(container, previous ?? []);
    },
);

export function holdChoiceStock(
    input: HoldChoiceStock | WorkflowData<HoldChoiceStock>,
): WorkflowData<StockChange[]> {
    const changes = holdChoiceStockStep(input);
    reportStock({ changes, orderId: input.orderId }).config({
        name: 'report-choice-stock',
    });
    return changes;
}

export const useChoiceStock = createStep(
    'use-choice-stock',
    async ({ orderId }: OrderStock, { container }) => {
        const previous = await changeHolds(
            container,
            await readHoldsOfOrder(container, orderId),
            spendHeldPieces,
        );
        return new StepResponse(
            previous.map(({ externalId }) => externalId),
            previous,
        );
    },
    async (previous, { container }) => {
        await putHoldsBack(container, previous ?? []);
    },
);

export const freeChoiceStock = createStep(
    'free-choice-stock',
    async ({ orderId }: OrderStock, { container }) => {
        const previous = await changeHolds(
            container,
            await readHoldsOfOrder(container, orderId),
            freeAllPieces,
        );
        return new StepResponse(
            previous.map(({ externalId }) => externalId),
            previous,
        );
    },
    async (previous, { container }) => {
        await putHoldsBack(container, previous ?? []);
    },
);

export const giveBackChoiceStock = createStep(
    'give-back-choice-stock',
    async ({ key, lines }: GiveBackChoiceStock, { container }) => {
        const pieces = new Map(
            lines.map((line) => [
                choiceReservationId(line.lineId, line.choiceId),
                line.pieces,
            ]),
        );
        const previous = await changeHolds(
            container,
            await readHolds(container, [
                ...new Set(lines.map(({ lineId }) => lineId)),
            ]),
            (hold) =>
                giveBackPieces(hold, key, pieces.get(hold.externalId) ?? 0),
        );
        return new StepResponse(
            previous.map(({ externalId }) => externalId),
            previous,
        );
    },
    async (previous, { container }) => {
        await putHoldsBack(container, previous ?? []);
    },
);
