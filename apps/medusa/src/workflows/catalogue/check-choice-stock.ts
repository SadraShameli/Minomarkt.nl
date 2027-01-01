import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState } from '@minomarkt/shared/values/order';
import { subMinutes } from 'date-fns';
import { z } from 'zod';

import { doEachTogether, mapTogether } from '~/lib/do-each';
import { findInGroups } from '~/lib/find-in-groups';
import { readProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { ChoicesService } from '~/modules/choices/service';
import { readLastChange, readRecord } from '~/modules/orders/history';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import {
    type ChoiceHold,
    freeChoiceStock,
    givenBackPieces,
    holdChoiceStock,
    lineIdOf,
    readChoiceItems,
    readEveryHold,
    readStockLines,
    readStockLinesOfOrders,
    type StockLine,
    useChoiceStock,
    wantedChoices,
} from '~/workflows/stock/choice-stock';

const MOST_ORDERS = 50;
const MINUTES_TO_SETTLE = 10;
const LINE_START = 'ordli_';
const BORDER = ':';

export const ChoicePhase = {
    Free: 'free',
    Held: 'held',
    Used: 'used',
} as const;

export type ChoicePhase = (typeof ChoicePhase)[keyof typeof ChoicePhase];

const PHASES = {
    [OrderState.WaitingForPayment]: ChoicePhase.Held,
    [OrderState.PaymentExpired]: ChoicePhase.Free,
    [OrderState.Received]: ChoicePhase.Held,
    [OrderState.Preparing]: ChoicePhase.Held,
    [OrderState.Ready]: ChoicePhase.Used,
    [OrderState.PickedUp]: ChoicePhase.Used,
    [OrderState.NotPickedUp]: ChoicePhase.Used,
    [OrderState.CancelRequested]: ChoicePhase.Free,
    [OrderState.Cancelled]: ChoicePhase.Free,
} as const satisfies Readonly<Record<OrderState, ChoicePhase>>;

export const HELD_CHOICES_INDEX = `
    create index if not exists "IDX_reservation_item_held"
        on "reservation_item" ("created_at")
        where "quantity" > 0 and "deleted_at" is null`;

const HeldRows = z.array(
    z.object({ external_id: z.string(), inventory_item_id: z.string() }),
);

const StockOwners = z.array(
    z.object({
        title: z.string().nullish(),
        variants: z
            .array(
                z
                    .object({
                        product: z
                            .object({ id: z.string(), title: z.string() })
                            .nullish(),
                    })
                    .nullish(),
            )
            .nullish(),
    }),
);

interface OrderToCheck {
    readonly orderId: string;
    readonly strayLineIds: readonly string[];
}

export interface ChoiceFacts {
    readonly countedIds: ReadonlySet<string>;
    readonly holds: readonly ChoiceHold[];
    readonly lines: readonly StockLine[];
    readonly phase: ChoicePhase;
}

export interface ChoiceRepair {
    readonly frees: boolean;
    readonly lines: readonly StockLine[];
    readonly spends: boolean;
    readonly wrongIds: readonly string[];
}

interface HeldRow {
    readonly choiceId: string;
    readonly itemId: string;
    readonly lineId: string;
}

export interface ChoiceStockCheck {
    readonly checked: number;
    readonly repaired: number;
    readonly wrong: number;
}

function wantedPieces(lines: readonly StockLine[]): Map<string, number> {
    return new Map(
        wantedChoices(lines).map(({ externalId, line }) => [
            externalId,
            line.pieces,
        ]),
    );
}

function isRight(phase: ChoicePhase, hold: ChoiceHold, pieces: number) {
    const open = Math.max(0, pieces - givenBackPieces(hold));
    switch (phase) {
        case ChoicePhase.Held: {
            return hold.used === 0 && hold.held === open;
        }
        case ChoicePhase.Used: {
            return hold.held === 0 && hold.used === open;
        }
        case ChoicePhase.Free: {
            return hold.held === 0 && hold.used === 0;
        }
    }
}

export function planChoiceRepair({
    countedIds,
    holds,
    lines,
    phase,
}: ChoiceFacts): ChoiceRepair {
    const pieces = wantedPieces(lines);
    const known = Map.groupBy(holds, ({ externalId }) => externalId);
    const wrong = [...known].filter(
        ([id, [hold, ...doubles]]) =>
            hold !== undefined &&
            (doubles.length > 0 || !isRight(phase, hold, pieces.get(id) ?? 0)),
    );
    const missing =
        phase === ChoicePhase.Held
            ? [...pieces.keys()].filter(
                  (id) => countedIds.has(id) && !known.has(id),
              )
            : [];
    const hasSpent = wrong.some(
        ([, rows]) => rows.length > 1 || rows.some(({ used }) => used > 0),
    );
    return {
        frees: wrong.length > 0 && (hasSpent || phase === ChoicePhase.Free),
        lines:
            phase === ChoicePhase.Free
                ? []
                : lines.map((line) => ({
                      ...line,
                      choiceIds: line.choiceIds.filter(
                          (choiceId) =>
                              phase === ChoicePhase.Held ||
                              known.has(`${line.lineId}${BORDER}${choiceId}`),
                      ),
                  })),
        spends: phase === ChoicePhase.Used,
        wrongIds: [...wrong.map(([id]) => id), ...missing],
    };
}

const NOTHING_WRONG: ChoiceRepair = {
    frees: false,
    lines: [],
    spends: false,
    wrongIds: [],
};

async function readRepair(
    scope: MedusaContainer,
    { orderId, strayLineIds }: OrderToCheck,
): Promise<ChoiceRepair> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    if ((await readLastChange(orders, orderId)) === null) {
        return NOTHING_WRONG;
    }
    const [{ state }, present] = await Promise.all([
        readRecord(orders, orderId),
        readStockLines(scope, orderId),
    ]);
    const presentIds = present.map(({ lineId }) => lineId);
    const strays = strayLineIds.filter((id) => !presentIds.includes(id));
    const [holds, items] = await Promise.all([
        readEveryHold(scope, [...presentIds, ...strays]),
        readChoiceItems(scope, wantedChoices(present)),
    ]);
    const repair = planChoiceRepair({
        countedIds: new Set(items.keys()),
        holds,
        lines: present,
        phase: PHASES[state],
    });
    return {
        ...repair,
        lines: [
            ...repair.lines,
            ...strays.map((lineId) => ({
                choiceIds: [],
                dishId: '',
                lineId,
                pieces: 0,
            })),
        ],
    };
}

async function findWrongOrders(
    scope: MedusaContainer,
    group: readonly OrderToCheck[],
): Promise<OrderToCheck[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const orderIds = group.map(({ orderId }) => orderId);
    const [changes, records, linesOf] = await Promise.all([
        orders.listOrderStateChanges(
            { order_id: orderIds },
            { select: ['id', 'order_id'] },
        ),
        orders.listOrderRecords(
            { order_id: orderIds },
            { select: ['id', 'order_id', 'state'] },
        ),
        readStockLinesOfOrders(scope, orderIds),
    ]);
    const lines = [...linesOf.values()].flat();
    const [holds, items] = await Promise.all([
        readEveryHold(scope, [
            ...new Set([
                ...lines.map(({ lineId }) => lineId),
                ...group.flatMap(({ strayLineIds }) => strayLineIds),
            ]),
        ]),
        readChoiceItems(scope, wantedChoices(lines)),
    ]);
    const started = new Set(changes.map((change) => change.order_id));
    const stateOf = new Map(records.map((row) => [row.order_id, row.state]));
    const holdsOf = Map.groupBy(holds, lineIdOf);
    const countedIds = new Set(items.keys());
    return group.filter(({ orderId, strayLineIds }) => {
        if (!started.has(orderId)) {
            return false;
        }
        const state = stateOf.get(orderId);
        const present = linesOf.get(orderId);
        if (state === undefined || present === undefined) {
            return true;
        }
        const lineIds = new Set([
            ...present.map(({ lineId }) => lineId),
            ...strayLineIds,
        ]);
        const { wrongIds } = planChoiceRepair({
            countedIds,
            holds: [...lineIds].flatMap((id) => holdsOf.get(id) ?? []),
            lines: present,
            phase: PHASES[state],
        });
        return wrongIds.length > 0;
    });
}

const planRepair = createStep(
    'plan-choice-repair',
    async (order: OrderToCheck, { container }) =>
        new StepResponse(await readRepair(container, order)),
);

const requireRepaired = createStep(
    'require-choices-repaired',
    async (order: OrderToCheck, { container }) => {
        const { wrongIds } = await readRepair(container, order);
        if (wrongIds.length > 0) {
            throw new Error(
                `Choice stock of order ${order.orderId} is still wrong.`,
            );
        }
        return new StepResponse(null);
    },
);

const repairChoiceStock = createWorkflow(
    'check-choice-stock',
    (input: WorkflowData<OrderToCheck>) => {
        const wrongIds = withWholeOrder(input.orderId, () => {
            const order = { orderId: input.orderId };
            const repair = planRepair(input);
            when(
                'choices-are-freed-first',
                { repair },
                (data) => data.repair.frees,
            ).then(() => {
                freeChoiceStock(order);
                freeChoiceStock(order).config({ name: 'free-double-choices' });
            });
            when(
                'choices-are-held',
                { repair },
                ({ repair: { lines, wrongIds: wrong } }) =>
                    wrong.length > 0 && lines.length > 0,
            ).then(() => {
                holdChoiceStock(
                    transform({ input, repair }, (data) => ({
                        allowBackorder: true,
                        lines: data.repair.lines,
                        orderId: data.input.orderId,
                    })),
                );
            });
            when(
                'choices-are-used',
                { repair },
                ({ repair: { spends, wrongIds: wrong } }) =>
                    wrong.length > 0 && spends,
            ).then(() => {
                useChoiceStock(order);
            });
            when(
                'choices-were-wrong',
                { repair },
                (data) => data.repair.wrongIds.length > 0,
            ).then(() => {
                requireRepaired(input);
            });
            return repair.wrongIds;
        });
        return new WorkflowResponse(wrongIds);
    },
);

async function readHeldRows(scope: MedusaContainer): Promise<HeldRow[]> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'reservation',
            fields: ['external_id', 'inventory_item_id'],
            filters: {
                created_at: { $lt: subMinutes(new Date(), MINUTES_TO_SETTLE) },
                external_id: { $like: `${LINE_START}%${BORDER}%` },
                quantity: { $gt: 0 },
            },
        });
    return HeldRows.parse(data).map((row) => {
        const [lineId = '', choiceId = ''] = row.external_id.split(BORDER);
        return { choiceId, itemId: row.inventory_item_id, lineId };
    });
}

async function readOrdersOfLines(
    scope: MedusaContainer,
    lineIds: readonly string[],
): Promise<Map<string, string>> {
    if (lineIds.length === 0) {
        return new Map();
    }
    const rows = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderLineAmounts(
            { line_item_id: [...new Set(lineIds)] },
            { select: ['id', 'line_item_id', 'order_id'] },
        );
    return new Map(rows.map((row) => [row.line_item_id, row.order_id]));
}

async function readRecentOrders(scope: MedusaContainer): Promise<string[]> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { placed_at: { $lt: subMinutes(new Date(), MINUTES_TO_SETTLE) } },
            {
                order: { updated_at: 'DESC' },
                select: ['id', 'order_id'],
                take: MOST_ORDERS,
            },
        );
    return records.map((record) => record.order_id);
}

async function readWronglyHolding(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<string[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: [...new Set(orderIds)] },
            {
                order: { updated_at: 'DESC' },
                select: ['id', 'order_id', 'state'],
            },
        );
    return records
        .filter(({ state }) => PHASES[state] !== ChoicePhase.Held)
        .map((record) => record.order_id);
}

async function tellWrongOrder(
    scope: MedusaContainer,
    orderId: string,
    wrongId: string,
): Promise<void> {
    const [lineId = '', choiceId = ''] = wrongId.split(BORDER);
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [record, [row], lines] = await Promise.all([
        readRecord(orders, orderId),
        orders.listOrderLineAmounts({ line_item_id: lineId }, { take: 1 }),
        readStockLines(scope, orderId),
    ]);
    const choices = OrderedChoices.catch([]).parse(row?.choices);
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.ChoiceStockWrong,
            subject: { id: orderId, type: 'order' },
            values: {
                alert: AlertKind.ChoiceStockWrong,
                choice:
                    choices.find((choice) => choice.choiceId === choiceId)
                        ?.label ?? choiceId,
                dishId:
                    lines.find((line) => line.lineId === lineId)?.dishId ??
                    lineId,
                name: row?.name ?? '',
                orderNumber: String(record.visible_number),
            },
        },
    });
}

async function tellHeldForNobody(
    scope: MedusaContainer,
    { choiceId, itemId, lineId }: HeldRow,
): Promise<void> {
    const [{ data }, [choice]] = await Promise.all([
        scope.resolve(ContainerRegistrationKeys.QUERY).graph({
            entity: 'inventory_item',
            fields: ['title', 'variants.product.id', 'variants.product.title'],
            filters: { id: itemId },
        }),
        scope
            .resolve<ChoicesService>(CHOICES_MODULE)
            .listChoices({ id: choiceId }, { take: 1 }),
    ]);
    const [owner] = StockOwners.parse(data);
    const product = owner?.variants?.[0]?.product;
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.ChoiceStockWrong,
            subject: { id: lineId, type: 'order' },
            values: {
                alert: AlertKind.ChoiceStockWrong,
                choice: choice?.label ?? owner?.title ?? choiceId,
                dishId: product?.id ?? itemId,
                name: product?.title ?? owner?.title ?? '',
                orderNumber: null,
            },
        },
    });
}

async function checkOrder(
    scope: MedusaContainer,
    order: OrderToCheck,
): Promise<'repaired' | 'right' | 'wrong'> {
    const { wrongIds } = await readRepair(scope, order);
    const [first] = wrongIds;
    if (first === undefined) {
        return 'right';
    }
    try {
        const { result } = await repairChoiceStock(scope).run({ input: order });
        return result.length > 0 ? 'repaired' : 'right';
    } catch (error) {
        if (readProblem(error)?.code === ProblemCode.Busy) {
            return 'right';
        }
        captureError(
            new Error('The stock of a choice was not repaired', {
                cause: error,
            }),
        );
        await tellWrongOrder(scope, order.orderId, first);
        return 'wrong';
    }
}

interface HoldsToCheck {
    readonly forNobody: readonly HeldRow[];
    readonly orders: readonly OrderToCheck[];
}

async function readHoldsToCheck(
    scope: MedusaContainer,
    onlyOrder: string | null,
): Promise<HoldsToCheck> {
    const held = await readHeldRows(scope);
    const orderOf = await readOrdersOfLines(
        scope,
        held.map(({ lineId }) => lineId),
    );
    const linesOf = Map.groupBy(
        [...new Set(held.map(({ lineId }) => lineId))],
        (lineId) => orderOf.get(lineId),
    );
    const found: readonly string[][] =
        onlyOrder === null
            ? await Promise.all([
                  readWronglyHolding(scope, [...orderOf.values()]),
                  readRecentOrders(scope),
              ])
            : [[onlyOrder]];
    const orderIds = [...new Set(found.flat())].slice(0, MOST_ORDERS);
    return {
        forNobody:
            onlyOrder === null
                ? held.filter(({ lineId }) => !orderOf.has(lineId))
                : [],
        orders: orderIds.map((orderId) => ({
            orderId,
            strayLineIds: linesOf.get(orderId) ?? [],
        })),
    };
}

export async function findWrongChoices(
    scope: MedusaContainer,
    onlyOrder: string | null = null,
): Promise<{
    readonly checked: number;
    readonly forNobody: number;
    readonly wrongOrders: readonly string[];
}> {
    const { forNobody, orders } = await readHoldsToCheck(scope, onlyOrder);
    const wrong = await mapTogether(orders, async (order) => {
        const { wrongIds } = await readRepair(scope, order);
        return wrongIds.length > 0 ? [order.orderId] : [];
    });
    return {
        checked: orders.length,
        forNobody: forNobody.length,
        wrongOrders: wrong.flat(),
    };
}

export async function checkChoiceStock(
    scope: MedusaContainer,
    onlyOrder: string | null = null,
): Promise<ChoiceStockCheck> {
    const { forNobody, orders } = await readHoldsToCheck(scope, onlyOrder);
    const wrongOrders = await findInGroups(orders, (group) =>
        findWrongOrders(scope, group),
    );
    let repaired = 0;
    let wrong = forNobody.length;
    await doEachTogether(
        [
            ...forNobody.map((row) => () => tellHeldForNobody(scope, row)),
            ...wrongOrders.map((order) => async () => {
                const answer = await checkOrder(scope, order);
                repaired += answer === 'repaired' ? 1 : 0;
                wrong += answer === 'wrong' ? 1 : 0;
            }),
        ],
        (work) => work(),
    );
    return { checked: orders.length, repaired, wrong };
}
