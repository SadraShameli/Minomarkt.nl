import type { MedusaContainer } from '@medusajs/framework/types';
import { addMinutes, dayOf, momentOf } from '@minomarkt/shared/dates';
import type {
    Cents,
    ClockTime,
    Moment,
} from '@minomarkt/shared/shapes/basics';
import { Day } from '@minomarkt/shared/shapes/basics';
import type { OrderInShort } from '@minomarkt/shared/shapes/order';
import { OrderState, PayState } from '@minomarkt/shared/values/order';
import { captureException } from '@sentry/bun';
import { z } from 'zod';

import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PICKUP_MODULE } from '../../../modules/pickup/index.ts';
import type { PickupService } from '../../../modules/pickup/service.ts';
import { bookingOfNow } from './order-facts.ts';
import { readInShort } from './order-in-short.ts';

export const BoardGroup = {
    Late: 'late',
    LateReady: 'lateReady',
    Today: 'today',
    Later: 'later',
    NoTime: 'noTime',
    Earlier: 'earlier',
} as const;
export type BoardGroup = (typeof BoardGroup)[keyof typeof BoardGroup];

export const BoardFilter = {
    All: 'all',
    Now: 'now',
    LaterToday: 'laterToday',
    Future: 'future',
    NoTime: 'noTime',
    Earlier: 'earlier',
} as const;
export type BoardFilter = (typeof BoardFilter)[keyof typeof BoardFilter];

export const BoardShown = {
    Open: 'open',
    Finished: 'finished',
    All: 'all',
} as const;
export type BoardShown = (typeof BoardShown)[keyof typeof BoardShown];

export const BoardQuestion = z.object({
    day: Day.nullable().default(null),
    filter: z.enum(BoardFilter).default(BoardFilter.All),
    shown: z.enum(BoardShown).default(BoardShown.Open),
});
export type BoardQuestion = z.infer<typeof BoardQuestion>;

export interface BrokenOrder {
    readonly id: string;
    readonly number: string;
}

export interface BoardTime {
    readonly end: ClockTime;
    readonly orders: readonly OrderInShort[];
    readonly start: ClockTime;
}

export interface DayBoard {
    readonly averageCents: Cents;
    readonly count: number;
    readonly day: Day;
    readonly perState: Readonly<Partial<Record<OrderState, number>>>;
    readonly times: readonly BoardTime[];
    readonly totalCents: Cents;
}

export interface OpenBoard {
    readonly count: number;
    readonly groups: readonly {
        readonly group: BoardGroup;
        readonly orders: readonly OrderInShort[];
    }[];
    readonly totalCents: Cents;
}

export interface Board {
    readonly broken: readonly BrokenOrder[];
    readonly day: DayBoard;
    readonly open: OpenBoard;
    readonly readAt: Moment;
    readonly toHandOver: readonly string[];
}

const SOON_MINUTES = 120;

export const OPEN_STATES: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
];

type Placed = Pick<OrderInShort, 'pickup' | 'state'>;

export function groupOf({ pickup, state }: Placed, now: Date): BoardGroup {
    if (pickup === null) {
        return BoardGroup.NoTime;
    }
    const today = dayOf(now);
    if (momentOf(pickup.day, pickup.end) < now) {
        if (pickup.day < today) {
            return BoardGroup.Earlier;
        }
        return state === OrderState.Ready
            ? BoardGroup.LateReady
            : BoardGroup.Late;
    }
    return pickup.day > today ? BoardGroup.Later : BoardGroup.Today;
}

export function isInFilter(
    order: Placed,
    filter: BoardFilter,
    now: Date,
): boolean {
    const group = groupOf(order, now);
    const isSoon =
        order.pickup !== null &&
        momentOf(order.pickup.day, order.pickup.start) <
            addMinutes(now, SOON_MINUTES);
    switch (filter) {
        case BoardFilter.All:
            return true;
        case BoardFilter.Now:
            return (
                group === BoardGroup.Late ||
                group === BoardGroup.LateReady ||
                (group === BoardGroup.Today && isSoon)
            );
        case BoardFilter.LaterToday:
            return group === BoardGroup.Today && !isSoon;
        case BoardFilter.Future:
            return group === BoardGroup.Later;
        case BoardFilter.NoTime:
            return group === BoardGroup.NoTime;
        case BoardFilter.Earlier:
            return group === BoardGroup.Earlier;
    }
}

function sortKeyOf({ number, pickup, placedAt }: OrderInShort): string {
    const moment =
        pickup === null
            ? placedAt
            : momentOf(pickup.day, pickup.start).toISOString();
    return `${moment} ${number.padStart(12, '0')}`;
}

function byTime(orders: readonly OrderInShort[]): OrderInShort[] {
    return orders.toSorted((one, other) =>
        sortKeyOf(one).localeCompare(sortKeyOf(other)),
    );
}

function sumOf(orders: readonly OrderInShort[]): Cents {
    return orders.reduce((sum, { totalCents }) => sum + totalCents, 0);
}

function isOpen({ state }: Placed): boolean {
    return OPEN_STATES.includes(state);
}

function hasValue({ payState, state }: OrderInShort): boolean {
    return (
        state !== OrderState.Cancelled &&
        state !== OrderState.CancelRequested &&
        payState !== PayState.Refunded
    );
}

export function boardOfDay(
    day: Day,
    orders: readonly OrderInShort[],
    shown: BoardShown,
): DayBoard {
    const ofDay = byTime(orders.filter(({ pickup }) => pickup?.day === day));
    const counted = ofDay.filter(hasValue);
    const totalCents = sumOf(counted);
    const perState: Partial<Record<OrderState, number>> = {};
    for (const { state } of ofDay) {
        perState[state] = (perState[state] ?? 0) + 1;
    }
    const times = new Map<
        string,
        { end: ClockTime; orders: OrderInShort[]; start: ClockTime }
    >();
    for (const order of ofDay) {
        const isShown =
            shown === BoardShown.All ||
            isOpen(order) === (shown === BoardShown.Open);
        if (order.pickup !== null && isShown) {
            const { end, start } = order.pickup;
            const key = `${start}-${end}`;
            const time = times.get(key) ?? { end, orders: [], start };
            time.orders.push(order);
            times.set(key, time);
        }
    }
    return {
        averageCents:
            counted.length === 0
                ? 0
                : Math.round(totalCents / counted.length),
        count: ofDay.length,
        day,
        perState,
        times: [...times.values()],
        totalCents,
    };
}

export function boardOfOpen(
    orders: readonly OrderInShort[],
    filter: BoardFilter,
    now: Date,
): OpenBoard {
    const listed = byTime(
        orders.filter((order) => isOpen(order) && isInFilter(order, filter, now)),
    );
    const groups = Map.groupBy(listed, (order) => groupOf(order, now));
    return {
        count: listed.length,
        groups: Object.values(BoardGroup).flatMap((group) => {
            const own = groups.get(group);
            return own ? [{ group, orders: own }] : [];
        }),
        totalCents: sumOf(listed),
    };
}

export function toHandOver(
    orders: readonly OrderInShort[],
    now: Date,
): string[] {
    return byTime(orders)
        .filter(
            ({ pickup, state }) =>
                state === OrderState.Ready && pickup?.day === dayOf(now),
        )
        .map(({ id }) => id);
}

async function readPlannedOn(
    scope: MedusaContainer,
    day: Day,
): Promise<string[]> {
    const pickup = scope.resolve<PickupService>(PICKUP_MODULE);
    const onDay = await pickup.listPickupBookings(
        { day, order_id: { $ne: null } },
        { select: ['id', 'order_id'] },
    );
    const orderIds = [
        ...new Set(onDay.flatMap(({ order_id }) => order_id ?? [])),
    ];
    if (orderIds.length === 0) {
        return [];
    }
    const all = await pickup.listPickupBookings(
        { order_id: orderIds },
        { order: { created_at: 'DESC', id: 'DESC' } },
    );
    const ofOrders = Map.groupBy(all, ({ order_id }) => order_id);
    return orderIds.filter(
        (id) => bookingOfNow(ofOrders.get(id) ?? [])?.day === day,
    );
}

async function readRecords(
    scope: MedusaContainer,
    day: Day,
): Promise<OrderRow[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const records = await orders.listOrderRecords({
        $or: [
            { state: [...OPEN_STATES] },
            { order_id: await readPlannedOn(scope, day) },
        ],
    });
    return records.filter(
        ({ received_at, state }) =>
            OPEN_STATES.includes(state) || received_at !== null,
    );
}

async function readEachInShort(
    scope: MedusaContainer,
    records: readonly OrderRow[],
): Promise<Pick<Board, 'broken'> & { orders: OrderInShort[] }> {
    try {
        return { broken: [], orders: await readInShort(scope, records) };
    } catch (fault) {
        const orders: OrderInShort[] = [];
        const broken: BrokenOrder[] = [];
        for (const record of records) {
            try {
                orders.push(...(await readInShort(scope, [record])));
            } catch (error) {
                captureException(
                    new Error('An order could not be shown on the board', {
                        cause: error,
                    }),
                    { tags: { order: record.order_id } },
                );
                broken.push({
                    id: record.order_id,
                    number: String(record.visible_number),
                });
            }
        }
        if (orders.length === 0) {
            throw fault;
        }
        return { broken, orders };
    }
}

export async function readBoard(
    scope: MedusaContainer,
    { day, filter, shown }: BoardQuestion,
): Promise<Board> {
    const now = new Date();
    const wantedDay = day ?? dayOf(now);
    const { broken, orders } = await readEachInShort(
        scope,
        await readRecords(scope, wantedDay),
    );
    return {
        broken,
        day: boardOfDay(wantedDay, orders, shown),
        open: boardOfOpen(orders, filter, now),
        readAt: now.toISOString(),
        toHandOver: toHandOver(orders, now),
    };
}
