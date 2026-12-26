import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    ORDER_STATE_NAMES,
    SOURCE_NAMES,
} from '@minomarkt/emails/lib/names';
import { choiceText } from '@minomarkt/shared/choices/choice-text';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { OrderedPackage } from '@minomarkt/shared/shapes/catalogue';
import type { ReportValue } from '@minomarkt/shared/shapes/report';
import {
    AmountPart,
    OrderState,
    PaymentOutcome,
} from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { LEDGER_MODULE } from '../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../modules/ledger/service.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import type { StoredRow } from '../../place/write-amount-rows.ts';
import { choicesOf } from '../../staff-orders/read/order-lines.ts';
import { addMoney, type OrderWithMoney, splitRows } from './money-facts.ts';
import { readReportOrders, ReportDate } from './order-facts.ts';
import { OwnPeriod } from './period.ts';
import { WAY_NAMES } from './staff-figures.ts';
import { readCouponsOfOrders } from './standard/coupon-codes.ts';
import {
    ERASED_CUSTOMER,
    type OrderContact,
    readContacts,
} from './standard/people.ts';
import { cents, count, day, text } from './view.ts';

const RATE_PARTS = 100;

const COLUMNS_BEFORE_VAT = [
    'Nummer',
    'Geplaatst op',
    'Stand',
    'Afhaaldag',
    'Afhaaltijd',
    'Opgehaald op',
    'Naam',
    'Telefoon',
    'E-mail',
    'Account of gast',
    'Opmerking van de klant',
    'Gerechten',
    'Herkomst',
    'Betaalmethode',
    'Nummer bij Mollie',
    'Kortingscodes',
    'Bruto',
    'Pakketkorting',
    'Korting met code',
    'Korting met punten',
    'Statiegeld',
    'Totaal',
];

const COLUMNS_AFTER_VAT = [
    'Btw andere tarieven',
    'Terugbetaald',
    'Nog open',
];

export const OrderExportQuestion = z.object({
    date: z.enum(ReportDate).default(ReportDate.OrderDay),
    period: OwnPeriod,
    states: z.array(z.enum(OrderState)).default([]),
});
export type OrderExportQuestion = z.infer<typeof OrderExportQuestion>;

type Cell = ReportValue | null;

export interface OrderExport {
    readonly columns: readonly string[];
    readonly turns: AsyncGenerator<Cell[][]>;
}

interface TurnFacts {
    readonly codes: ReadonlyMap<string, readonly string[]>;
    readonly contacts: ReadonlyMap<string, OrderContact>;
    readonly notes: ReadonlyMap<string, readonly string[]>;
    readonly packages: ReadonlyMap<string, string>;
}

const Items = z.array(
    z.object({
        id: z.string(),
        metadata: z
            .object({ package: OrderedPackage.pick({ name: true }).nullish() })
            .nullish(),
    }),
);

function cellOf(value: string | null | undefined): Cell {
    return value ? text(value) : null;
}

function momentCell(moment: Date | null): Cell {
    return moment === null ? null : text(`${dayOf(moment)} ${timeOf(moment)}`);
}

async function readRates(scope: MedusaContainer): Promise<number[]> {
    const rates = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listVatRates({}, { select: ['id', 'rate'] });
    return [...new Set(rates.map(({ rate }) => rate))].toSorted(
        (one, other) => one - other,
    );
}

async function readPackages(
    scope: MedusaContainer,
    lineIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_line_item',
            fields: ['id', 'metadata'],
            filters: { id: [...lineIds] },
        });
    return new Map(
        Items.parse(data).flatMap(({ id, metadata }) =>
            metadata?.package ? [[id, metadata.package.name] as const] : [],
        ),
    );
}

async function readNotes(
    scope: MedusaContainer,
    orderIds: string[],
): Promise<TurnFacts['notes']> {
    const notes = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderNotes(
            { from_customer: true, order_id: orderIds },
            { order: { created_at: 'ASC', id: 'ASC' } },
        );
    return new Map(
        [...Map.groupBy(notes, ({ order_id }) => order_id)].map(
            ([orderId, own]) => [orderId, own.map((note) => note.text)],
        ),
    );
}

async function readTurnFacts(
    scope: MedusaContainer,
    orders: readonly OrderWithMoney[],
): Promise<TurnFacts> {
    const orderIds = orders.map(({ record }) => record.order_id);
    const [coupons, contacts, notes, packages] = await Promise.all([
        readCouponsOfOrders(scope, orderIds),
        readContacts(scope, orderIds),
        readNotes(scope, orderIds),
        readPackages(
            scope,
            orders.flatMap(({ money }) =>
                money.lines.map(({ line_item_id }) => line_item_id),
            ),
        ),
    ]);
    const codes = new Map(
        [...Map.groupBy(coupons, ({ orderId }) => orderId)].map(
            ([orderId, own]) => [
                orderId,
                own.flatMap(({ promotion }) => promotion?.code ?? []),
            ],
        ),
    );
    return { codes, contacts, notes, packages };
}

function dishesText(
    { money }: OrderWithMoney,
    packages: TurnFacts['packages'],
): string {
    return money.lines
        .filter(({ amount, part }) => part === AmountPart.Goods && amount > 0)
        .map((line) => {
            const choices = choicesOf(line).map(choiceText).join(', ');
            const ofPackage = packages.get(line.line_item_id);
            return [
                `${line.amount} × ${line.name}`,
                ...(choices ? [`(${choices})`] : []),
                ...(ofPackage ? [`uit ${ofPackage}`] : []),
            ].join(' ');
        })
        .join('; ');
}

type AmountColumn =
    | 'coupon_cents'
    | 'gross_cents'
    | 'net_cents'
    | 'package_cents'
    | 'points_cents'
    | 'vat_cents';

function sumOf(rows: readonly StoredRow[], column: AmountColumn): Cell {
    return cents(rows.reduce((total, row) => total + row[column], 0));
}

function amountCells(
    { facts, money }: OrderWithMoney,
    rates: readonly number[],
): Cell[] {
    const { sales } = splitRows(money.ledger);
    const goods = sales.filter(({ part }) => part === AmountPart.Goods);
    const deposit = sales.filter(({ part }) => part === AmountPart.Deposit);
    return [
        sumOf(goods, 'gross_cents'),
        sumOf(goods, 'package_cents'),
        sumOf(goods, 'coupon_cents'),
        sumOf(goods, 'points_cents'),
        sumOf(deposit, 'net_cents'),
        sumOf(sales, 'net_cents'),
        ...rates.map((rate) =>
            sumOf(
                sales.filter(({ vat_rate }) => vat_rate === rate),
                'vat_cents',
            ),
        ),
        sumOf(
            sales.filter(({ vat_rate }) => !rates.includes(vat_rate)),
            'vat_cents',
        ),
        cents(facts.refundedCents),
        cents(facts.openCents),
    ];
}

function lineOf(
    order: OrderWithMoney,
    { codes, contacts, notes, packages }: TurnFacts,
    rates: readonly number[],
): Cell[] {
    const { facts, money, origin, pickup, record } = order;
    const orderId = record.order_id;
    const contact = contacts.get(orderId);
    const isErased = contact === undefined || contact.name === ERASED_CUSTOMER;
    const mollieNumbers = money.online
        .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
        .flatMap(({ mollie_id }) => mollie_id ?? []);
    return [
        count(record.visible_number),
        momentCell(record.placed_at),
        text(ORDER_STATE_NAMES[record.state]),
        pickup === null ? null : day(pickup.day),
        pickup === null
            ? null
            : text(`${timeOf(pickup.startsAt)} tot ${timeOf(pickup.endsAt)}`),
        momentCell(record.picked_up_at),
        text(contact?.name ?? ERASED_CUSTOMER),
        isErased ? null : cellOf(contact.phone),
        isErased ? null : cellOf(contact.email),
        text(contact?.accountId ? 'Account' : 'Gast'),
        isErased ? null : cellOf(notes.get(orderId)?.join(' ')),
        cellOf(dishesText(order, packages)),
        text(SOURCE_NAMES[origin]),
        text(WAY_NAMES[facts.way]),
        cellOf(mollieNumbers.join(', ')),
        cellOf(codes.get(orderId)?.join(', ')),
        ...amountCells(order, rates),
    ];
}

async function* readTurns(
    scope: MedusaContainer,
    { date, period, states }: OrderExportQuestion,
    rates: readonly number[],
): AsyncGenerator<Cell[][]> {
    const turns = readReportOrders(scope, {
        date,
        period,
        placedBefore: null,
    });
    for await (const turn of turns) {
        const orders = await addMoney(
            scope,
            turn.filter(
                ({ record }) =>
                    states.length === 0 || states.includes(record.state),
            ),
        );
        if (orders.length > 0) {
            const facts = await readTurnFacts(scope, orders);
            yield orders.map((order) => lineOf(order, facts, rates));
        }
    }
}

export async function readOrderExport(
    scope: MedusaContainer,
    question: OrderExportQuestion,
): Promise<OrderExport> {
    const rates = await readRates(scope);
    return {
        columns: [
            ...COLUMNS_BEFORE_VAT,
            ...rates.map((rate) => `Btw ${rate / RATE_PARTS}%`),
            ...COLUMNS_AFTER_VAT,
        ],
        turns: readTurns(scope, question, rates),
    };
}
