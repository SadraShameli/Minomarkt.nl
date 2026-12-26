import type { MedusaContainer } from '@medusajs/framework/types';
import { addDays, dayOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import {
    PaymentOutcome,
    PaymentState,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';

import { LEDGER_MODULE } from '../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../modules/ledger/service.ts';
import {
    MollieResult,
    type ReadAnswer,
    readChargebacksSince,
    readPaymentsSince,
    readRefundsSince,
} from '../../../modules/mollie/client.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import { endOfRefund } from '../../payments/sync-refunds.ts';
import {
    type MoneyRows,
    readMoneyRows,
} from '../../staff-orders/read/order-money.ts';
import { netOf } from './money-facts.ts';
import { isIn, momentsOf, type Period } from './period.ts';
import {
    buildReport,
    cents,
    count,
    DateName,
    day,
    figure,
    figuresBlock,
    tableBlock,
    text,
    textBlock,
} from './view.ts';

const DAYS_FROM_MAKING_TO_PAYING = 31;
const TITLE = 'Vergelijking met Mollie';
const CONTENTS = [
    'Online betalingen, terugbetalingen en teruggehaalde bedragen.',
    'Zonder onbetaalde betalingen, met die van geannuleerde bestellingen.',
    'Contant geld staat er niet in.',
].join(' ');
const NO_ANSWER = 'Mollie antwoordt niet. Probeer het zo opnieuw.';

export const ItemKind = {
    Payment: 'Betaling',
    Refund: 'Terugbetaling',
    Chargeback: 'Teruggehaald door de bank',
} as const;

export type ItemKind = (typeof ItemKind)[keyof typeof ItemKind];

export const ItemState = {
    Paid: 'Betaald',
    NotPaid: 'Niet betaald',
    Accepted: 'Aangenomen',
    Failed: 'Mislukt',
    Taken: 'Teruggehaald',
    Returned: 'Teruggegeven',
} as const;

export type ItemState = (typeof ItemState)[keyof typeof ItemState];

export const DifferenceReason = {
    ByHand: 'Met de hand terugbetaald',
    OpenRefund: 'Terugbetaling loopt nog',
    OtherDay: 'Andere dag',
} as const;

export type DifferenceReason =
    (typeof DifferenceReason)[keyof typeof DifferenceReason];

export interface MoneyItem {
    readonly cents: number;
    readonly day: Day;
    readonly kind: ItemKind;
    readonly number: string;
    readonly state: ItemState;
}

export interface ShopItem extends MoneyItem {
    readonly isReturned: boolean;
    readonly orderId: string;
}

export interface Compared {
    readonly different: readonly (readonly [MoneyItem, ShopItem])[];
    readonly equal: readonly ShopItem[];
    readonly onlyMollie: readonly MoneyItem[];
    readonly onlyShop: readonly ShopItem[];
    readonly returned: readonly ShopItem[];
}

const OPEN_REFUNDS: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

const NOTHING_HAPPENED: readonly ItemState[] = [
    ItemState.NotPaid,
    ItemState.Failed,
];

function add<Row>(
    rows: readonly Row[],
    centsOf: (row: Row) => number,
): number {
    return rows.reduce((total, row) => total + centsOf(row), 0);
}

export function compareItems(
    atMollie: readonly MoneyItem[],
    inShop: readonly ShopItem[],
    period: Period,
): Compared {
    const keyOf = ({ kind, number }: MoneyItem): string => `${kind}:${number}`;
    const ours = new Map(inShop.map((item) => [keyOf(item), item]));
    const theirs = new Map(atMollie.map((item) => [keyOf(item), item]));
    const isInPeriod = (item: MoneyItem | undefined): boolean =>
        item !== undefined && isIn(item.day, period);
    const keys = [...new Set([...theirs.keys(), ...ours.keys()])].filter(
        (key) => isInPeriod(theirs.get(key)) || isInPeriod(ours.get(key)),
    );
    const compared = {
        different: [] as [MoneyItem, ShopItem][],
        equal: [] as ShopItem[],
        onlyMollie: [] as MoneyItem[],
        onlyShop: [] as ShopItem[],
        returned: [] as ShopItem[],
    };
    for (const key of keys) {
        const mollie = theirs.get(key);
        const shop = ours.get(key);
        const happened = [mollie, shop].some(
            (item) =>
                item !== undefined && !NOTHING_HAPPENED.includes(item.state),
        );
        if (!happened) {
            continue;
        }
        if (mollie === undefined) {
            if (shop !== undefined) {
                compared.onlyShop.push(shop);
            }
        } else if (shop === undefined) {
            compared.onlyMollie.push(mollie);
        } else if (mollie.cents !== shop.cents || mollie.state !== shop.state) {
            compared.different.push([mollie, shop]);
        } else if (shop.isReturned) {
            compared.returned.push(shop);
        } else {
            compared.equal.push(shop);
        }
    }
    return compared;
}

function valuesOf<Value>(answer: ReadAnswer<Value[]>): Value[] | null {
    return answer.result === MollieResult.Done ? answer.value : null;
}

async function readMollie({ from }: Period): Promise<MoneyItem[] | null> {
    const start = momentsOf({ from, to: from }).from;
    const made = momentsOf({
        from: addDays(from, -DAYS_FROM_MAKING_TO_PAYING),
        to: from,
    }).from;
    const [payments, refunds, chargebacks] = [
        valuesOf(await readPaymentsSince(made)),
        valuesOf(await readRefundsSince(start)),
        valuesOf(await readChargebacksSince(start)),
    ];
    if (payments === null || refunds === null || chargebacks === null) {
        return null;
    }
    return [
        ...payments.map((payment) => ({
            cents: payment.amountCents,
            day: dayOf(new Date(payment.paidAt ?? payment.createdAt)),
            kind: ItemKind.Payment,
            number: payment.id,
            state:
                payment.status === PaymentState.Paid
                    ? ItemState.Paid
                    : ItemState.NotPaid,
        })),
        ...refunds.map((refund) => ({
            cents: refund.amountCents,
            day: dayOf(new Date(refund.createdAt)),
            kind: ItemKind.Refund,
            number: refund.id,
            state:
                endOfRefund(refund.status) === RefundState.Failed
                    ? ItemState.Failed
                    : ItemState.Accepted,
        })),
        ...chargebacks.map((chargeback) => ({
            cents: chargeback.amountCents,
            day: dayOf(new Date(chargeback.createdAt)),
            kind: ItemKind.Chargeback,
            number: chargeback.id,
            state:
                chargeback.reversedAt === null
                    ? ItemState.Taken
                    : ItemState.Returned,
        })),
    ];
}

async function readShop(
    scope: MedusaContainer,
    period: Period,
    atMollie: readonly MoneyItem[],
): Promise<ShopItem[]> {
    const service = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const { from, until } = momentsOf(period);
    const numbersOf = (wanted: ItemKind): string[] =>
        atMollie
            .filter(({ kind }) => kind === wanted)
            .map(({ number }) => number);
    const within = { $gte: from, $lt: until };
    const [paidIn, paidKnown, backIn, backKnown, takenIn, takenKnown] =
        await Promise.all([
            service.listMolliePayments({ paid_at: within }),
            service.listMolliePayments({
                mollie_id: numbersOf(ItemKind.Payment),
            }),
            service.listRefundRecords({
                accepted_at: within,
                way: RefundWay.Online,
            }),
            service.listRefundRecords({
                mollie_refund_id: numbersOf(ItemKind.Refund),
            }),
            service.listChargebacks({
                charged_back_on: { $gte: period.from, $lte: period.to },
            }),
            service.listChargebacks({
                mollie_id: numbersOf(ItemKind.Chargeback),
            }),
        ]);
    const unique = <Row extends { id: string }>(rows: Row[]): Row[] => [
        ...new Map(rows.map((row) => [row.id, row])).values(),
    ];
    const refunds = unique([...backIn, ...backKnown]);
    const chargebacks = unique([...takenIn, ...takenKnown]);
    const known = unique([...paidIn, ...paidKnown]);
    const others = await service.listMolliePayments({
        id: [
            ...refunds.flatMap(({ mollie_payment_id: id }) =>
                id === null ? [] : [id],
            ),
            ...chargebacks.map((row) => row.mollie_payment_id),
        ],
    });
    const paymentOf = new Map(
        [...known, ...others].map((payment) => [payment.id, payment]),
    );
    const isReturned = (id: string | null): boolean =>
        paymentOf.get(id ?? '')?.outcome === PaymentOutcome.PaidBack;
    return [
        ...known.map((payment) => ({
            cents: payment.amount_cents,
            day: dayOf(new Date(payment.paid_at ?? payment.created_at)),
            isReturned: isReturned(payment.id),
            kind: ItemKind.Payment,
            number: payment.mollie_id ?? payment.id,
            orderId: payment.order_id,
            state:
                payment.state === PaymentState.Paid
                    ? ItemState.Paid
                    : ItemState.NotPaid,
        })),
        ...[
            ...Map.groupBy(
                refunds,
                (refund) => refund.mollie_refund_id ?? refund.id,
            ),
        ].flatMap(([number, own]) => {
            const [first] = own;
            return first
                ? [
                      {
                          cents: add(own, ({ amount_cents }) => amount_cents),
                          day: dayOf(
                              new Date(first.accepted_at ?? first.requested_at),
                          ),
                          isReturned: isReturned(first.mollie_payment_id),
                          kind: ItemKind.Refund,
                          number,
                          orderId: first.order_id,
                          state:
                              first.state === RefundState.Failed
                                  ? ItemState.Failed
                                  : ItemState.Accepted,
                      },
                  ]
                : [];
        }),
        ...chargebacks.flatMap((row) => {
            const payment = paymentOf.get(row.mollie_payment_id);
            return payment
                ? [
                      {
                          cents: row.amount_cents,
                          day: row.charged_back_on,
                          isReturned: false,
                          kind: ItemKind.Chargeback,
                          number: row.mollie_id,
                          orderId: payment.order_id,
                          state:
                              row.reversed_on === null
                                  ? ItemState.Taken
                                  : ItemState.Returned,
                      },
                  ]
                : [];
        }),
    ];
}

function signedCents({ cents: amount, kind, state }: MoneyItem): number {
    if (NOTHING_HAPPENED.includes(state) || state === ItemState.Returned) {
        return 0;
    }
    return kind === ItemKind.Payment ? amount : 0 - amount;
}

interface OrderDifference {
    readonly ledgerCents: number;
    readonly mollieCents: number;
    readonly orderId: string;
    readonly reason: DifferenceReason | null;
}

function onlineOf(money: MoneyRows, period: Period | null): number {
    const isCounted = (at: Day): boolean =>
        period === null || isIn(at, period);
    const cashIds = new Set(
        money.cash
            .filter(({ taken_back_at }) => taken_back_at === null)
            .map(({ id }) => id),
    );
    const cashCents =
        add(
            money.cash.filter(
                (row) =>
                    cashIds.has(row.id) &&
                    isCounted(dayOf(new Date(row.received_at))),
            ),
            ({ amount_cents }) => amount_cents,
        ) -
        add(
            money.refunds.filter(
                ({ accepted_at: at, cash_payment_id: id, state }) =>
                    id !== null &&
                    cashIds.has(id) &&
                    state !== RefundState.Failed &&
                    at !== null &&
                    isCounted(dayOf(new Date(at))),
            ),
            ({ amount_cents }) => amount_cents,
        );
    return (
        netOf(money.ledger.filter(({ booked_on: at }) => isCounted(at))) -
        cashCents
    );
}

function mollieOfAllDays(money: MoneyRows): number {
    const booked = new Set(
        money.online
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .map(({ id }) => id),
    );
    return (
        add(
            money.online.filter(({ id }) => booked.has(id)),
            ({ amount_cents }) => amount_cents,
        ) -
        add(
            money.refunds.filter(
                ({ mollie_payment_id: id, state, way }) =>
                    id !== null &&
                    booked.has(id) &&
                    way === RefundWay.Online &&
                    (state === RefundState.AtMollie ||
                        state === RefundState.Done),
            ),
            ({ amount_cents }) => amount_cents,
        ) -
        add(
            money.chargebacks.filter(({ reversed_on }) => reversed_on === null),
            ({ amount_cents }) => amount_cents,
        )
    );
}

export function reasonOf(money: MoneyRows): DifferenceReason | null {
    const isByHand = money.refunds.some(
        ({ mollie_payment_id: id, state, way }) =>
            id !== null &&
            way === RefundWay.ByHand &&
            state !== RefundState.Failed,
    );
    if (isByHand) {
        return DifferenceReason.ByHand;
    }
    if (money.refunds.some(({ state }) => OPEN_REFUNDS.includes(state))) {
        return DifferenceReason.OpenRefund;
    }
    return onlineOf(money, null) === mollieOfAllDays(money)
        ? DifferenceReason.OtherDay
        : null;
}

async function compareLedger(
    scope: MedusaContainer,
    period: Period,
    items: readonly ShopItem[],
    atMollie: readonly MoneyItem[],
): Promise<OrderDifference[]> {
    const rows = await scope
        .resolve<LedgerService>(LEDGER_MODULE)
        .listAmountRows(
            { booked_on: { $gte: period.from, $lte: period.to } },
            { select: ['id', 'order_id'] },
        );
    const sold = items.filter(({ isReturned }) => !isReturned);
    const orderIds = [
        ...new Set([
            ...rows.map(({ order_id }) => order_id),
            ...sold.map(({ orderId }) => orderId),
        ]),
    ];
    const moneyOf = await readMoneyRows(scope, orderIds);
    const orderOf = new Map(
        sold.map(({ kind, number, orderId }) => [`${kind}:${number}`, orderId]),
    );
    const perOrder = Map.groupBy(
        atMollie.filter((item) => isIn(item.day, period)),
        ({ kind, number }) => orderOf.get(`${kind}:${number}`),
    );
    return orderIds.flatMap((orderId) => {
        const money = moneyOf(orderId);
        const isOnline = money.online.some(
            ({ outcome }) => outcome === PaymentOutcome.Booked,
        );
        if (!isOnline) {
            return [];
        }
        const mollieCents = add(perOrder.get(orderId) ?? [], signedCents);
        const ledgerCents = onlineOf(money, period);
        return [
            {
                ledgerCents,
                mollieCents,
                orderId,
                reason:
                    ledgerCents === mollieCents ? null : reasonOf(money),
            },
        ];
    });
}

async function readNumbers(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<(orderId: string) => string> {
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: [...new Set(orderIds)] },
            { select: ['id', 'order_id', 'visible_number'] },
        );
    const numbers = new Map(
        records.map((record) => [record.order_id, record.visible_number]),
    );
    return (orderId) => `#${numbers.get(orderId) ?? orderId}`;
}

function shopTable(
    title: string,
    items: readonly ShopItem[],
    numberOf: (orderId: string) => string,
): ReportBlock {
    return tableBlock(
        title,
        ['Bestelling', 'Soort', 'Nummer', 'Dag', 'Bedrag'],
        items.map((item) => [
            text(numberOf(item.orderId)),
            text(item.kind),
            text(item.number),
            day(item.day),
            cents(item.cents),
        ]),
    );
}

function report(period: Period, blocks: readonly ReportBlock[]): ReportView {
    return buildReport({
        title: TITLE,
        date: DateName.MollieDay,
        period,
        contents: CONTENTS,
        madeAt: new Date(),
        blocks,
    });
}

export async function compareWithMollie(
    scope: MedusaContainer,
    period: Period,
): Promise<ReportView> {
    const atMollie = await readMollie(period);
    if (atMollie === null) {
        return report(period, [textBlock('Mollie', NO_ANSWER)]);
    }
    const inShop = await readShop(scope, period, atMollie);
    const compared = compareItems(atMollie, inShop, period);
    const orders = await compareLedger(scope, period, inShop, atMollie);
    const numberOf = await readNumbers(scope, [
        ...inShop.map(({ orderId }) => orderId),
        ...orders.map(({ orderId }) => orderId),
    ]);
    const ledgerCents = add(orders, (order) => order.ledgerCents);
    const mollieCents = add(orders, (order) => order.mollieCents);
    const unknownCents = add(compared.onlyMollie, signedCents);
    const equalOf = (kind: ItemKind): ShopItem[] =>
        compared.equal.filter((item) => item.kind === kind);
    return report(period, [
        figuresBlock(
            'Gelijk',
            Object.values(ItemKind).flatMap((kind) => [
                figure(kind, count(equalOf(kind).length)),
                figure(
                    `${kind}, bedrag`,
                    cents(add(equalOf(kind), (item) => item.cents)),
                ),
            ]),
        ),
        tableBlock(
            'Alleen bij Mollie',
            ['Soort', 'Nummer', 'Dag', 'Bedrag'],
            compared.onlyMollie.map((item) => [
                text(item.kind),
                text(item.number),
                day(item.day),
                cents(item.cents),
            ]),
        ),
        shopTable('Alleen in de shop', compared.onlyShop, numberOf),
        tableBlock(
            'Ander bedrag of andere stand',
            [
                'Bestelling',
                'Soort',
                'Nummer',
                'Bij Mollie',
                'Stand bij Mollie',
                'In de shop',
                'Stand in de shop',
            ],
            compared.different.map(([mollie, shop]) => [
                text(numberOf(shop.orderId)),
                text(shop.kind),
                text(shop.number),
                cents(mollie.cents),
                text(mollie.state),
                cents(shop.cents),
                text(shop.state),
            ]),
        ),
        shopTable('Automatisch terugbetaald', compared.returned, numberOf),
        figuresBlock('Online omzet', [
            figure('Geboekt', cents(ledgerCents)),
            figure('Bij Mollie', cents(mollieCents + unknownCents)),
            figure(
                'Verschil',
                cents(ledgerCents - mollieCents - unknownCents),
            ),
        ]),
        tableBlock(
            'Verschil per bestelling',
            ['Bestelling', 'Geboekt', 'Bij Mollie', 'Reden'],
            orders
                .filter((order) => order.ledgerCents !== order.mollieCents)
                .map((order) => [
                    text(numberOf(order.orderId)),
                    cents(order.ledgerCents),
                    cents(order.mollieCents),
                    text(order.reason ?? 'Onbekend'),
                ]),
        ),
    ]);
}
