import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ORDER_STATE_NAMES,
    SOURCE_NAMES,
} from '@minomarkt/emails/lib/names';
import type { ReportBlock, ReportValue } from '@minomarkt/shared/shapes/report';
import { AmountPart } from '@minomarkt/shared/values/order';

import type { Period } from '../period.ts';
import { WAY_NAMES } from '../staff-figures.ts';
import { cents, count, day as dayValue, text } from '../view.ts';
import { readCouponsOfOrders } from './coupon-codes.ts';
import {
    ERASED_CUSTOMER,
    readContacts,
    readPeopleOfOrders,
} from './people.ts';
import {
    comparisonBlocks,
    courseBlock,
    type DatedOrder,
    readDatedOrders,
    readWithCompared,
    sortedTable,
    type StandardQuestion,
} from './question.ts';

const COLUMNS = [
    'Datum',
    'Nummer',
    'Stand',
    'Klant',
    'Nieuw of terugkerend',
    'Gerechten',
    'Stuks',
    'Kortingscodes',
    'Netto omzet',
    'Herkomst',
    'Betaalmethode',
];

function dishesOf({ money }: DatedOrder) {
    return money.lines.filter(
        ({ amount, part }) => part === AmountPart.Goods && amount > 0,
    );
}

function piecesOf(order: DatedOrder): number {
    return dishesOf(order).reduce((total, { amount }) => total + amount, 0);
}

function netSalesOf({ rows }: DatedOrder): number {
    return rows
        .filter(({ row }) => row.part === AmountPart.Goods)
        .reduce((total, { row }) => total + row.base_cents, 0);
}

function sumOf(
    orders: readonly DatedOrder[],
    amountOf: (order: DatedOrder) => number,
): number {
    return orders.reduce((total, order) => total + amountOf(order), 0);
}

function totalsOf(orders: readonly DatedOrder[]): ReportValue[] {
    return [
        count(orders.length),
        count(sumOf(orders, piecesOf)),
        cents(sumOf(orders, netSalesOf)),
    ];
}

export async function ordersReport(
    scope: MedusaContainer,
    { compare, date, sort }: StandardQuestion,
    period: Period,
): Promise<ReportBlock[]> {
    const [[orders, earlier], people] = await Promise.all([
        readWithCompared(compare, period, (asked) =>
            readDatedOrders(scope, date, asked),
        ),
        readPeopleOfOrders(scope),
    ]);
    const orderIds = orders.map(({ record }) => record.order_id);
    const [contacts, coupons] = await Promise.all([
        readContacts(scope, orderIds),
        readCouponsOfOrders(scope, orderIds),
    ]);
    const codes = Map.groupBy(coupons, ({ orderId }) => orderId);
    const dated = orders.map((order) => ({
        at: order.rows[0]?.at ?? order.at,
        day: order.rows[0]?.day ?? order.day ?? period.from,
        order,
    }));
    const rows = dated.map(({ day, order }) => {
        const { facts, origin, record } = order;
        const isFirst = people.get(record.order_id)?.isFirst ?? true;
        return [
            dayValue(day),
            count(record.visible_number),
            text(ORDER_STATE_NAMES[record.state]),
            text(contacts.get(record.order_id)?.name ?? ERASED_CUSTOMER),
            text(isFirst ? 'Nieuw' : 'Terugkerend'),
            text(
                dishesOf(order)
                    .map(({ amount, name }) => `${amount} × ${name}`)
                    .join(', '),
            ),
            count(piecesOf(order)),
            text(
                (codes.get(record.order_id) ?? [])
                    .flatMap(({ promotion }) => promotion?.code ?? [])
                    .join(', '),
            ),
            cents(netSalesOf(order)),
            text(SOURCE_NAMES[origin]),
            text(WAY_NAMES[facts.way]),
        ];
    });
    const totals = totalsOf(orders);
    const [number, pieces, netSales] = totals;
    return [
        sortedTable('Bestellingen', COLUMNS, rows, sort, [
            number ?? null,
            null,
            null,
            null,
            null,
            pieces ?? null,
            null,
            netSales ?? null,
            null,
            null,
        ]),
        ...comparisonBlocks(
            compare,
            ['Bestellingen', 'Stuks', 'Netto omzet'],
            totals,
            earlier && totalsOf(earlier),
        ),
        courseBlock(
            period,
            dated.map(({ at, day }) => ({ at, day, value: 1 })),
            count,
        ),
    ];
}
