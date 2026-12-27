import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import {
    AmountRowKind,
    PaymentOutcome,
    PayMethod,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import { readSettings } from '../../../modules/system/settings/read.ts';
import {
    standingRows,
    type StoredRow,
} from '../../place/write-amount-rows.ts';
import {
    type MoneyRows,
    readMoneyRows,
} from '../../staff-orders/read/order-money.ts';
import {
    CHARGEBACK_KINDS,
    moneyFactsOf,
    netOf,
    REFUND_KINDS,
    SALE_KINDS,
} from './money-facts.ts';
import { OtherWay, type WayPaid } from './order-facts.ts';
import { momentsOf, type Period } from './period.ts';
import { WAY_NAMES } from './staff-figures.ts';
import { partName, perRate, rateCell, readTaxRows } from './standard/vat.ts';
import {
    checkSources,
    checkSums,
    isDifferent,
    type TaxDifference,
} from './tax-check.ts';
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

const ORDERS_AT_ONCE = 500;
const STILL_OPEN = 'Nog open';

const { Sale, Change, Refund, RefundFailed } = AmountRowKind;
const { Chargeback, ChargebackReversed, Reversed } = AmountRowKind;

const PARTS: readonly {
    readonly kinds: readonly AmountRowKind[];
    readonly title: string;
}[] = [
    { kinds: SALE_KINDS, title: 'Omzet per tarief' },
    { kinds: REFUND_KINDS, title: 'Terugbetaald' },
    { kinds: CHARGEBACK_KINDS, title: 'Teruggehaald door de bank' },
    { kinds: [Reversed], title: 'Vervallen' },
    {
        kinds: Object.values(AmountRowKind),
        title: 'Totaal, grondslag en btw om aan te geven',
    },
];

export const KIND_NAMES = {
    [Sale]: 'Verkoop',
    [Change]: 'Wijziging',
    [Refund]: 'Terugbetaling',
    [RefundFailed]: 'Terugbetaling mislukt',
    [Chargeback]: 'Teruggehaald door de bank',
    [ChargebackReversed]: 'Terug van de bank',
    [Reversed]: 'Vervallen',
} as const satisfies Readonly<Record<AmountRowKind, string>>;

const RATE_COLUMNS = [
    'Onderdeel',
    'Tarief',
    'Bruto',
    'Pakketkorting',
    'Kortingscode',
    'Punten',
    'Netto met btw',
    'Grondslag',
    'Btw',
];

export const AMOUNTS = [
    'gross_cents',
    'package_cents',
    'coupon_cents',
    'points_cents',
    'net_cents',
    'base_cents',
    'vat_cents',
] as const;

interface TaxOrder {
    readonly money: MoneyRows;
    readonly record: OrderRow;
    readonly rows: readonly StoredRow[];
}

export interface TaxReport {
    readonly differences: readonly TaxDifference[];
    readonly view: ReportView;
}

async function readTaxOrders(
    scope: MedusaContainer,
    rows: readonly StoredRow[],
): Promise<TaxOrder[]> {
    const perOrder = Map.groupBy(rows, ({ order_id }) => order_id);
    const orderIds = [...perOrder.keys()];
    const orders: TaxOrder[] = [];
    for (let start = 0; start < orderIds.length; start += ORDERS_AT_ONCE) {
        const turn = orderIds.slice(start, start + ORDERS_AT_ONCE);
        const [records, moneyOf] = await Promise.all([
            scope
                .resolve<OrdersService>(ORDERS_MODULE)
                .listOrderRecords(
                    { order_id: turn },
                    { order: { visible_number: 'ASC' } },
                ),
            readMoneyRows(scope, turn),
        ]);
        if (records.length !== turn.length) {
            throw new Error('Amounts of the period have no order.');
        }
        orders.push(
            ...records.map((record) => ({
                money: moneyOf(record.order_id),
                record,
                rows: perOrder.get(record.order_id) ?? [],
            })),
        );
    }
    return orders;
}

function rateBlock(
    title: string,
    kinds: readonly AmountRowKind[],
    rows: readonly StoredRow[],
): ReportBlock {
    const own = rows.filter(({ kind }) => kinds.includes(kind));
    const sums = (counted: readonly StoredRow[]) =>
        AMOUNTS.map((column) =>
            cents(counted.reduce((total, row) => total + row[column], 0)),
        );
    return tableBlock(title, RATE_COLUMNS, [
        ...perRate(own).map(([first, ofRate]) => [
            text(partName(first.part)),
            rateCell(first),
            ...sums(ofRate),
        ]),
        [text('Totaal'), null, ...sums(own)],
    ]);
}

function wayGroup(way: WayPaid): string {
    const isOwnLine =
        way === PayMethod.Ideal ||
        way === PayMethod.CreditCard ||
        way === OtherWay.Cash;
    return WAY_NAMES[isOwnLine ? way : OtherWay.Other];
}

function dividedOver(order: TaxOrder): (readonly [string, number])[] {
    const { cash, online, refunds } = order.money;
    const { openCents, way } = moneyFactsOf(order, order.money);
    const inPeriod = netOf(order.rows);
    const backOf = (paymentId: string): number =>
        refunds
            .filter(
                ({ cash_payment_id, mollie_payment_id, state }) =>
                    (state === RefundState.AtMollie ||
                        state === RefundState.Done) &&
                    (cash_payment_id ?? mollie_payment_id) === paymentId,
            )
            .reduce((total, { amount_cents }) => total + amount_cents, 0);
    const payments = [
        ...online
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .map(({ amount_cents, id, method }) => ({
                backCents: backOf(id),
                name: wayGroup(method ?? OtherWay.Other),
                paidCents: amount_cents,
            })),
        ...cash
            .filter(({ taken_back_at }) => taken_back_at === null)
            .map(({ amount_cents, id }) => ({
                backCents: backOf(id),
                name: wayGroup(OtherWay.Cash),
                paidCents: amount_cents,
            })),
    ];
    const options = [
        payments.map(
            ({ backCents, name, paidCents }) =>
                [name, paidCents - backCents] as const,
        ),
        payments.map(({ name, paidCents }) => [name, paidCents] as const),
    ];
    const fitting = options.find(
        (parts) =>
            parts.reduce((total, [, part]) => total + part, openCents) ===
            inPeriod,
    );
    return fitting === undefined
        ? [[wayGroup(way), inPeriod]]
        : [...fitting, [STILL_OPEN, openCents]];
}

function waysBlock(orders: readonly TaxOrder[]): ReportBlock {
    const names = [
        wayGroup(PayMethod.Ideal),
        wayGroup(PayMethod.CreditCard),
        wayGroup(OtherWay.Other),
        wayGroup(OtherWay.Cash),
        STILL_OPEN,
    ];
    const divided = orders.flatMap(dividedOver);
    const sumOf = (parts: typeof divided): number =>
        parts.reduce((total, [, part]) => total + part, 0);
    return tableBlock(
        'Per betaalmethode',
        ['Betaalmethode', 'Netto met btw'],
        [
            ...names.map((name) => [
                text(name),
                cents(sumOf(divided.filter(([own]) => own === name))),
            ]),
            [text('Totaal'), cents(sumOf(divided))],
        ],
    );
}

async function countDifferences(
    scope: MedusaContainer,
    period: Period,
): Promise<number> {
    const { from, until } = momentsOf(period);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const refunds = await payments.listRefundRecords({
        accepted_at: { $gte: from, $lt: until },
        purpose: RefundPurpose.Difference,
        state: [RefundState.AtMollie, RefundState.Done],
    });
    return refunds.length;
}

function numbersOf(orders: readonly TaxOrder[], cheaper: number) {
    const sold = orders.filter(({ rows }) =>
        standingRows(rows).some(({ kind }) => kind === Sale),
    ).length;
    const refunds = orders.flatMap(
        ({ rows }) =>
            [
                ...new Set(
                    standingRows(rows)
                        .filter(({ kind }) => kind === Refund)
                        .map(({ source_id }) => source_id),
                ),
            ],
    ).length;
    return { cheaper, refunds, sold };
}

function correctionsBlock(
    orders: readonly TaxOrder[],
    { from }: Period,
): ReportBlock[] {
    const corrections = orders.flatMap(({ money, record, rows }) => {
        const [first] = standingRows(money.ledger);
        return first !== undefined && first.tax_day < from
            ? rows.map((row) => ({ number: record.visible_number, row }))
            : [];
    });
    return corrections.length === 0
        ? []
        : [
              tableBlock(
                  'Correcties na afloop',
                  [
                      'Bestelling',
                      'Btw-dag',
                      'Soort',
                      'Tarief',
                      'Netto met btw',
                      'Btw',
                  ],
                  corrections.map(({ number, row }) => [
                      count(number),
                      day(row.tax_day),
                      text(KIND_NAMES[row.kind]),
                      rateCell(row),
                      cents(row.net_cents),
                      cents(row.vat_cents),
                  ]),
              ),
          ];
}

function counted(amount: number, name: string): string {
    return `${amount} ${name}${amount === 1 ? '' : 'en'}`;
}

function checkBlocks(
    orders: readonly TaxOrder[],
    differences: readonly TaxDifference[],
    { cheaper, refunds, sold }: ReturnType<typeof numbersOf>,
): ReportBlock[] {
    if (differences.length === 0) {
        return [
            textBlock(
                'Controle',
                [
                    `Klopt: ${counted(sold, 'bestelling')}`,
                    `en ${counted(refunds + cheaper, 'terugbetaling')}.`,
                ].join(' '),
            ),
        ];
    }
    const numbers = new Map(
        orders.map(({ record }) => [record.order_id, record.visible_number]),
    );
    return [
        textBlock(
            'Controle',
            'De cijfers kloppen niet. Gebruik ze nog niet voor de aangifte.',
        ),
        tableBlock(
            'Verschillen',
            ['Bestelling', 'Wat', 'Verwacht', 'In het rapport', 'Verschil'],
            differences.map(
                ({ expectedCents, foundCents, orderId, what }) => {
                    const number = numbers.get(orderId);
                    return [
                        number === undefined ? text(orderId) : count(number),
                        text(what),
                        cents(expectedCents),
                        cents(foundCents),
                        cents(foundCents - expectedCents),
                    ];
                },
            ),
        ),
    ];
}

function filled(value: string) {
    return value === '' ? null : text(value);
}

export async function readTax(
    scope: MedusaContainer,
    period: Period,
    now: Date = new Date(),
): Promise<TaxReport> {
    const [company, rows, cheaper] = await Promise.all([
        readSettings(SettingGroup.Company),
        readTaxRows(scope, period),
        countDifferences(scope, period),
    ]);
    const orders = await readTaxOrders(scope, rows);
    const differences = [
        ...(await checkSums(scope, period, rows)),
        ...orders.flatMap(({ money, record }) => checkSources(record, money)),
    ].filter(isDifferent);
    const numbers = numbersOf(orders, cheaper);
    const view = buildReport({
        blocks: [
            ...checkBlocks(orders, differences, numbers),
            ...PARTS.map(({ kinds, title }) => rateBlock(title, kinds, rows)),
            waysBlock(orders),
            figuresBlock('Bestellingen', [
                figure('Bestellingen met een verkoop', count(numbers.sold)),
                figure(
                    'Terugbetalingen',
                    count(numbers.refunds + numbers.cheaper),
                ),
                figure(
                    'Waarvan na een goedkopere bestelling',
                    count(numbers.cheaper),
                ),
            ]),
            ...correctionsBlock(orders, period),
            figuresBlock('Bedrijf', [
                figure('Naam', filled(company.legalName)),
                figure('KvK', filled(company.kvk)),
                figure('Btw-nummer', filled(company.vat)),
            ]),
        ],
        contents: [
            'Zonder onbetaalde bestellingen.',
            'Verkoop, terugbetalingen en correcties staan apart.',
            'Een geannuleerde bestelling en een terugbetaling gaan eraf op hun eigen dag.',
        ].join(' '),
        date: DateName.TaxDay,
        madeAt: now,
        period,
        title: 'Btw-rapport',
    });
    return { differences, view };
}

export async function readTaxReport(
    scope: MedusaContainer,
    period: Period,
    now: Date = new Date(),
): Promise<ReportView> {
    return (await readTax(scope, period, now)).view;
}
