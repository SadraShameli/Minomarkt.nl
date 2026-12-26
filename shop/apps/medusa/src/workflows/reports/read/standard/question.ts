import type { MedusaContainer } from '@medusajs/framework/types';
import { addDays, dayOf, timeOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';
import { OrderState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import type { StoredRow } from '../../../place/write-amount-rows.ts';
import {
    addMoney,
    netOf,
    type OrderWithMoney,
    type SplitRows,
    splitRows,
} from '../money-facts.ts';
import { readReportOrders, ReportDate } from '../order-facts.ts';
import {
    closedPeriod,
    ClosedKind,
    daysOf,
    isIn,
    lengthOf,
    OwnPeriod,
    type Period,
    periodBefore,
    yearBefore,
} from '../period.ts';
import {
    barsBlock,
    DateName,
    shortDayText,
    tableBlock,
    text,
} from '../view.ts';

const HOURS_IN_DAY = 24;
const LETTERS_OF_MONTH = 7;
const LETTERS_OF_YEAR = 4;
const MONTHS_IN_QUARTER = 3;

export const StandardReport = {
    Sales: 'sales',
    Orders: 'orders',
    Dishes: 'dishes',
    Categories: 'categories',
    Coupons: 'coupons',
    Customers: 'customers',
    Stock: 'stock',
    Vat: 'vat',
} as const;

export type StandardReport =
    (typeof StandardReport)[keyof typeof StandardReport];

export const Comparison = {
    Before: 'before',
    LastYear: 'last_year',
} as const;

export type Comparison = (typeof Comparison)[keyof typeof Comparison];

export const StandardPeriod = {
    Today: 'today',
    Yesterday: 'yesterday',
    ThisWeek: 'this_week',
    LastWeek: 'last_week',
    ThisMonth: 'this_month',
    LastMonth: 'last_month',
    ThisQuarter: 'this_quarter',
    LastQuarter: 'last_quarter',
    ThisYear: 'this_year',
    LastYear: 'last_year',
} as const;

export type StandardPeriod =
    (typeof StandardPeriod)[keyof typeof StandardPeriod];

export const StockFilter = {
    All: 'all',
    Low: 'low',
    SoldOut: 'sold_out',
} as const;

export type StockFilter = (typeof StockFilter)[keyof typeof StockFilter];

export const StandardQuestion = z.object({
    compare: z.enum(Comparison).nullable().default(null),
    date: z.enum(ReportDate).default(ReportDate.BookedDay),
    period: z.union([z.enum(StandardPeriod), OwnPeriod]),
    sort: z
        .object({ column: z.int().nonnegative(), descending: z.boolean() })
        .nullable()
        .default(null),
    stock: z.enum(StockFilter).default(StockFilter.All),
});
export type StandardQuestion = z.infer<typeof StandardQuestion>;

export const DATE_NAMES = {
    [ReportDate.PickupDay]: DateName.PickupDay,
    [ReportDate.OrderDay]: DateName.OrderDay,
    [ReportDate.BookedDay]: DateName.BookedDay,
} as const satisfies Readonly<Record<ReportDate, DateName>>;

const COMPARISON_NAMES = {
    [Comparison.Before]: 'De periode ervoor',
    [Comparison.LastYear]: 'Dezelfde periode vorig jaar',
} as const satisfies Readonly<Record<Comparison, string>>;

export const Step = {
    Hour: 'hour',
    Day: 'day',
    Week: 'week',
    Month: 'month',
    Quarter: 'quarter',
    Year: 'year',
} as const;

export type Step = (typeof Step)[keyof typeof Step];

const LONGEST_FOR_STEP: readonly (readonly [days: number, step: Step])[] = [
    [1, Step.Hour],
    [31, Step.Day],
    [92, Step.Week],
    [731, Step.Month],
    [1827, Step.Quarter],
];

export interface DatedStep {
    readonly at: Date;
    readonly day: Day;
}

export interface DatedRow extends DatedStep {
    readonly row: StoredRow;
}

export interface DatedOrder extends OrderWithMoney {
    readonly day: Day | null;
    readonly at: Date;
    readonly rows: readonly DatedRow[];
    readonly split: SplitRows;
}

function monthsFrom(day: Day, months: number): Day {
    const [year = 0, month = 1] = day.split('-').map(Number);
    return dayOf(new Date(Date.UTC(year, month - 1 + months, 1, 12)));
}

function quarterStart(today: Day): Day {
    const month = Number(today.slice(LETTERS_OF_YEAR + 1, LETTERS_OF_MONTH));
    return monthsFrom(today, -((month - 1) % MONTHS_IN_QUARTER));
}

export function standardPeriodOf(
    asked: StandardQuestion['period'],
    now: Date,
): Period {
    const today = dayOf(now);
    const lastWeek = closedPeriod(ClosedKind.Week, today);
    const quarter = quarterStart(today);
    const year = Number(today.slice(0, LETTERS_OF_YEAR));
    switch (asked) {
        case StandardPeriod.Today:
            return { from: today, to: today };
        case StandardPeriod.Yesterday:
            return closedPeriod(ClosedKind.Day, today);
        case StandardPeriod.ThisWeek:
            return { from: addDays(lastWeek.to, 1), to: today };
        case StandardPeriod.LastWeek:
            return lastWeek;
        case StandardPeriod.ThisMonth:
            return { from: monthsFrom(today, 0), to: today };
        case StandardPeriod.LastMonth:
            return closedPeriod(ClosedKind.Month, today);
        case StandardPeriod.ThisQuarter:
            return { from: quarter, to: today };
        case StandardPeriod.LastQuarter:
            return {
                from: monthsFrom(quarter, -MONTHS_IN_QUARTER),
                to: addDays(quarter, -1),
            };
        case StandardPeriod.ThisYear:
            return { from: `${year}-01-01`, to: today };
        case StandardPeriod.LastYear:
            return { from: `${year - 1}-01-01`, to: `${year - 1}-12-31` };
        default:
            return { from: asked.from, to: asked.to };
    }
}

function comparedPeriod(
    comparison: Comparison,
    period: Period,
): Period {
    return comparison === Comparison.Before
        ? periodBefore(period)
        : yearBefore(period);
}

export function stepOf(period: Period): Step {
    const days = lengthOf(period);
    return (
        LONGEST_FOR_STEP.find(([longest]) => days <= longest)?.[1] ??
        Step.Year
    );
}

export function stepText(step: Step, { at, day }: DatedStep): string {
    switch (step) {
        case Step.Hour:
            return `${timeOf(at).slice(0, 2)}:00`;
        case Step.Day:
            return shortDayText(day);
        case Step.Week: {
            const daysSinceMonday = (new Date(day).getUTCDay() + 6) % 7;
            return `Week van ${shortDayText(addDays(day, -daysSinceMonday))}`;
        }
        case Step.Month:
            return shortDayText(`${day.slice(0, LETTERS_OF_MONTH)}-01`).replace(
                /^\d+ /,
                '',
            );
        case Step.Quarter: {
            const month = Number(
                day.slice(LETTERS_OF_YEAR + 1, LETTERS_OF_MONTH),
            );
            const quarter = Math.ceil(month / MONTHS_IN_QUARTER);
            return `Kwartaal ${quarter} ${day.slice(0, LETTERS_OF_YEAR)}`;
        }
        case Step.Year:
            return day.slice(0, LETTERS_OF_YEAR);
    }
}

export function stepsOf(step: Step, period: Period): string[] {
    if (step === Step.Hour) {
        return Array.from(
            { length: HOURS_IN_DAY },
            (_, hour) => `${String(hour).padStart(2, '0')}:00`,
        );
    }
    const at = new Date(0);
    return [
        ...new Set(daysOf(period).map((day) => stepText(step, { at, day }))),
    ];
}

export interface DatedValue extends DatedStep {
    readonly value: number;
}

export function courseBlock(
    period: Period,
    dated: readonly DatedValue[],
    kindOf: (value: number) => ReportValue,
): ReportBlock {
    const step = stepOf(period);
    const perStep = Map.groupBy(dated, (item) => stepText(step, item));
    return barsBlock(
        'Verloop',
        stepsOf(step, period).map((label) => ({
            label,
            value: kindOf(
                (perStep.get(label) ?? []).reduce(
                    (total, { value }) => total + value,
                    0,
                ),
            ),
        })),
    );
}

function bookedMoment({ booked_on, created_at }: StoredRow, from: Date): Date {
    return dayOf(created_at) === booked_on ? created_at : from;
}

function dateOrder(
    order: OrderWithMoney,
    date: ReportDate,
    period: Period,
): DatedOrder {
    const { ledger } = order.money;
    const { pickup, record } = order;
    const split = splitRows(ledger);
    if (date === ReportDate.BookedDay) {
        const first = split.sales[0];
        const rows = ledger
            .filter(({ booked_on }) => isIn(booked_on, period))
            .map((row) => ({
                at: bookedMoment(row, record.received_at ?? record.placed_at),
                day: row.booked_on,
                row,
            }));
        return {
            ...order,
            at: first
                ? bookedMoment(first, record.received_at ?? record.placed_at)
                : record.placed_at,
            day: first?.booked_on ?? null,
            rows,
            split,
        };
    }
    const at =
        date === ReportDate.OrderDay
            ? record.placed_at
            : (pickup?.startsAt ?? record.placed_at);
    const day =
        date === ReportDate.OrderDay
            ? dayOf(record.placed_at)
            : (pickup?.day ?? null);
    return {
        ...order,
        at,
        day,
        rows:
            day === null
                ? []
                : ledger.map((row) => ({ at, day, row })),
        split,
    };
}

export async function readDatedOrders(
    scope: MedusaContainer,
    date: ReportDate,
    period: Period,
): Promise<DatedOrder[]> {
    const orders: DatedOrder[] = [];
    const turns = readReportOrders(scope, {
        date,
        period,
        placedBefore: null,
    });
    for await (const turn of turns) {
        const withMoney = await addMoney(scope, turn);
        orders.push(
            ...withMoney.map((order) => dateOrder(order, date, period)),
        );
    }
    return orders;
}

export function wasSold({ record, split }: DatedOrder): boolean {
    return (
        record.state !== OrderState.Cancelled &&
        (split.dropped.length === 0 ||
            netOf(split.sales) + netOf(split.dropped) > 0)
    );
}

export function soldIn(
    orders: readonly DatedOrder[],
    period: Period,
): DatedOrder[] {
    return orders.filter(
        (order) =>
            order.day !== null && isIn(order.day, period) && wasSold(order),
    );
}

type Cell = ReportValue | null;

function compareValues(one: ReportValue, other: ReportValue): number {
    return typeof one.value === 'number' && typeof other.value === 'number'
        ? one.value - other.value
        : String(one.value).localeCompare(String(other.value), 'nl', {
              numeric: true,
          });
}

export function sortRows<Row extends { readonly cells: readonly Cell[] }>(
    rows: readonly Row[],
    sort: StandardQuestion['sort'],
): Row[] {
    if (sort === null) {
        return [...rows];
    }
    const direction = sort.descending ? -1 : 1;
    return rows.toSorted((one, other) => {
        const first = one.cells[sort.column] ?? null;
        const second = other.cells[sort.column] ?? null;
        if (first === null || second === null) {
            return Number(first === null) - Number(second === null);
        }
        return direction * compareValues(first, second);
    });
}

export function sortedTable(
    title: string,
    columns: readonly string[],
    rows: readonly (readonly Cell[])[],
    sort: StandardQuestion['sort'],
    total: readonly Cell[] | null = null,
): ReportBlock {
    return tableBlock(title, columns, [
        ...sortRows(
            rows.map((cells) => ({ cells })),
            sort,
        ).map(({ cells }) => cells),
        ...(total === null ? [] : [[text('Totaal'), ...total]]),
    ]);
}

export async function comparisonBlocks(
    compare: Comparison | null,
    period: Period,
    columns: readonly string[],
    total: readonly Cell[],
    readTotal: (period: Period) => Promise<readonly Cell[]>,
): Promise<ReportBlock[]> {
    if (compare === null) {
        return [];
    }
    const earlier = await readTotal(comparedPeriod(compare, period));
    return [
        tableBlock('Vergelijking', ['Periode', ...columns], [
            [text('Deze periode'), ...total],
            [text(COMPARISON_NAMES[compare]), ...earlier],
        ]),
    ];
}
