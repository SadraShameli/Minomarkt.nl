import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';
import { AmountPart } from '@minomarkt/shared/values/order';

import type { StoredRow } from '~/workflows/place/write-amount-rows';
import { daysOf, isIn, type Period } from '~/workflows/reports/read/period';
import {
    cents,
    count,
    day as dayValue,
    text,
} from '~/workflows/reports/read/view';

import {
    comparisonBlocks,
    courseBlock,
    type DatedOrder,
    type DatedStep,
    readDatedOrders,
    readWithCompared,
    sortedTable,
    type StandardQuestion,
    Step,
    stepOf,
    stepsOf,
    stepText,
} from './question';

const AMOUNT_COLUMNS = [
    'Bestellingen',
    'Bruto omzet',
    'Teruggegeven',
    'Pakketkorting',
    'Kortingscode',
    'Punten',
    'Netto omzet',
    'Btw',
    'Statiegeld',
    'Totaal',
];

export interface SalesAmounts {
    readonly backCents: number;
    readonly couponCents: number;
    readonly depositCents: number;
    readonly grossCents: number;
    readonly netSalesCents: number;
    readonly orders: number;
    readonly packageCents: number;
    readonly pointsCents: number;
    readonly totalCents: number;
    readonly vatCents: number;
}

interface CountedRow extends DatedStep {
    readonly isBack: boolean;
    readonly isSale: boolean;
    readonly row: StoredRow;
}

interface CountedOrders {
    readonly orders: readonly DatedStep[];
    readonly rows: readonly CountedRow[];
}

type NumberColumn = {
    [Name in keyof StoredRow]: StoredRow[Name] extends number ? Name : never;
}[keyof StoredRow];

function countRows(
    orders: readonly DatedOrder[],
    period: Period,
): CountedOrders {
    return {
        orders: orders.flatMap(({ at, day, split }) =>
            day !== null && isIn(day, period) && split.sales.length > 0
                ? [{ at, day }]
                : [],
        ),
        rows: orders.flatMap(({ rows, split }) => {
            const sales = new Set(split.sales);
            const back = new Set([
                ...split.chargebacks,
                ...split.dropped,
                ...split.refunds,
            ]);
            return rows.map(({ at, day, row }) => ({
                at,
                day,
                isBack: back.has(row),
                isSale: sales.has(row),
                row,
            }));
        }),
    };
}

function addUpSales({ orders, rows }: CountedOrders): SalesAmounts {
    const sum = (
        column: NumberColumn,
        counts: (row: CountedRow) => boolean = () => true,
    ): number =>
        rows.filter(counts).reduce((total, { row }) => total + row[column], 0);
    const isGoods = ({ row }: CountedRow): boolean =>
        row.part === AmountPart.Goods;
    const isGoodsSale = (counted: CountedRow): boolean =>
        counted.isSale && isGoods(counted);
    return {
        backCents: sum('net_cents', ({ isBack }) => isBack),
        couponCents: sum('coupon_cents', isGoodsSale),
        depositCents: sum('net_cents', (counted) => !isGoods(counted)),
        grossCents: sum('gross_cents', isGoodsSale),
        netSalesCents: sum('base_cents', isGoods),
        orders: orders.length,
        packageCents: sum('package_cents', isGoodsSale),
        pointsCents: sum('points_cents', isGoodsSale),
        totalCents: sum('net_cents'),
        vatCents: sum('vat_cents'),
    };
}

function cellsOf(amounts: SalesAmounts): ReportValue[] {
    return [
        count(amounts.orders),
        cents(amounts.grossCents),
        cents(amounts.backCents),
        cents(amounts.packageCents),
        cents(amounts.couponCents),
        cents(amounts.pointsCents),
        cents(amounts.netSalesCents),
        cents(amounts.vatCents),
        cents(amounts.depositCents),
        cents(amounts.totalCents),
    ];
}

function rowsPerStep(counted: CountedOrders, period: Period): ReportValue[][] {
    const fitting = stepOf(period);
    const step = fitting === Step.Hour ? Step.Day : fitting;
    const nameOf = (dated: DatedStep): string => stepText(step, dated);
    const orders = Map.groupBy(counted.orders, nameOf);
    const rows = Map.groupBy(counted.rows, nameOf);
    const labels =
        step === Step.Day
            ? daysOf(period).map((day) => ({
                  cell: dayValue(day),
                  name: stepText(step, { at: new Date(0), day }),
              }))
            : stepsOf(step, period).map((name) => ({
                  cell: text(name),
                  name,
              }));
    return labels.map(({ cell, name }) => [
        cell,
        ...cellsOf(
            addUpSales({
                orders: orders.get(name) ?? [],
                rows: rows.get(name) ?? [],
            }),
        ),
    ]);
}

export async function salesReport(
    scope: MedusaContainer,
    { compare, date, sort }: StandardQuestion,
    period: Period,
): Promise<ReportBlock[]> {
    const read = async (asked: Period): Promise<CountedOrders> =>
        countRows(await readDatedOrders(scope, date, asked), asked);
    const [counted, earlier] = await readWithCompared(compare, period, read);
    const rows = rowsPerStep(counted, period);
    const isByDate = sort?.column === 0;
    const total = cellsOf(addUpSales(counted));
    return [
        sortedTable(
            'Omzet',
            ['Datum', ...AMOUNT_COLUMNS],
            isByDate && sort.descending ? rows.toReversed() : rows,
            isByDate ? null : sort,
            total,
        ),
        ...comparisonBlocks(
            compare,
            AMOUNT_COLUMNS,
            total,
            earlier && cellsOf(addUpSales(earlier)),
        ),
        courseBlock(
            period,
            counted.rows.map(({ at, day, row }) => ({
                at,
                day,
                value: row.net_cents,
            })),
            cents,
        ),
    ];
}
