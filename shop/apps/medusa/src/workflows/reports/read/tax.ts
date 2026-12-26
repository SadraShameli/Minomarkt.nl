import type { MedusaContainer } from '@medusajs/framework/types';
import type { ReportBlock, ReportView } from '@minomarkt/shared/shapes/report';
import {
    AmountRowKind,
    PaymentOutcome,
    RefundPurpose,
} from '@minomarkt/shared/values/order';

import { LEDGER_MODULE } from '../../../modules/ledger/index.ts';
import type { LedgerService } from '../../../modules/ledger/service.ts';
import type { OrderRow } from '../../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import {
    standingRows,
    type StoredRow,
} from '../../place/write-amount-rows.ts';
import {
    moneyForStaff,
    type MoneyRows,
    readMoneyRows,
} from '../../staff-orders/read/order-money.ts';
import {
    CHARGEBACK_KINDS,
    netOf,
    REFUND_KINDS,
    SALE_KINDS,
} from './money-facts.ts';
import { type WayPaid, wayPaid } from './order-facts.ts';
import { momentsOf, type Period } from './period.ts';
import { WAY_NAMES } from './staff-figures.ts';
import {
    partName,
    perRate,
    rateCell,
    readTaxRows,
} from './standard/vat.ts';
import {
    checkOrder,
    checkSums,
    firstSaleDay,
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

const TITLE = 'Btw-rapport';
const CONTENTS = [
    'Met statiegeld en btw.',
    'Zonder bestellingen die nooit zijn ontvangen.',
    'Terugbetalingen en vervallen bestellingen staan apart.',
].join(' ');
const STILL_OPEN = 'Nog open';

const RATE_COLUMNS = [
    'Onderdeel',
    'Tarief',
    'Bruto',
    'Pakketkorting',
    'Kortingscode',
    'Punten',
    'Netto',
    'Grondslag',
    'Btw',
];

export const KIND_NAMES = {
    [AmountRowKind.Sale]: 'Verkoop',
    [AmountRowKind.Change]: 'Wijziging',
    [AmountRowKind.Refund]: 'Terugbetaling',
    [AmountRowKind.RefundFailed]: 'Terugbetaling mislukt',
    [AmountRowKind.Chargeback]: 'Teruggehaald door de bank',
    [AmountRowKind.ChargebackReversed]: 'Teruggegeven door de bank',
    [AmountRowKind.Reversed]: 'Vervallen',
} as const satisfies Readonly<Record<AmountRowKind, string>>;

const RATE_BLOCKS: readonly (readonly [string, readonly AmountRowKind[]])[] = [
    ['Omzet per tarief', SALE_KINDS],
    ['Terugbetaald', REFUND_KINDS],
    ['Teruggehaald door de bank', CHARGEBACK_KINDS],
    ['Vervallen', [AmountRowKind.Reversed]],
    ['Totaal', Object.values(AmountRowKind)],
];

interface TaxOrder {
    readonly money: MoneyRows;
    readonly orderId: string;
    readonly record: OrderRow;
    readonly rows: readonly StoredRow[];
}

export interface TaxCheck {
    readonly differences: readonly TaxDifference[];
    readonly orders: number;
    readonly refunds: number;
    readonly refundsOfDifference: number;
}

export interface TaxFigures {
    readonly check: TaxCheck;
    readonly numbers: ReadonlyMap<string, number>;
    readonly rows: readonly StoredRow[];
    readonly view: ReportView;
}

async function readTaxOrders(
    scope: MedusaContainer,
    rows: readonly StoredRow[],
): Promise<TaxOrder[]> {
    const ofOrder = Map.groupBy(rows, ({ order_id }) => order_id);
    const orderIds = [...ofOrder.keys()];
    const [records, moneyOf] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords({ order_id: orderIds }),
        readMoneyRows(scope, orderIds),
    ]);
    const recordOf = new Map(
        records.map((record) => [record.order_id, record]),
    );
    return orderIds.map((orderId) => {
        const record = recordOf.get(orderId);
        if (record === undefined) {
            throw new Error(`Order ${orderId} has amounts but no record.`);
        }
        return {
            money: moneyOf(orderId),
            orderId,
            record,
            rows: ofOrder.get(orderId) ?? [],
        };
    });
}

async function countDifferenceRefunds(
    scope: MedusaContainer,
    period: Period,
): Promise<number> {
    const { from, until } = momentsOf(period);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const refunds = await payments.listRefundRecords({
        accepted_at: { $gte: from, $lt: until },
        failed_at: null,
        purpose: RefundPurpose.Difference,
    });
    const online = await payments.listMolliePayments({
        id: refunds.flatMap(({ mollie_payment_id: id }) => (id ? [id] : [])),
        outcome: PaymentOutcome.Booked,
    });
    const booked = new Set(online.map(({ id }) => id));
    return refunds.filter(
        ({ mollie_payment_id: id }) => id === null || booked.has(id),
    ).length;
}

function countRefunds(rows: readonly StoredRow[]): number {
    return new Set(
        standingRows(rows)
            .filter(({ kind }) => kind === AmountRowKind.Refund)
            .map(({ source_id }) => source_id),
    ).size;
}

function amountCells(rows: readonly StoredRow[]) {
    const add = (centsOf: (row: StoredRow) => number) =>
        cents(rows.reduce((total, row) => total + centsOf(row), 0));
    return [
        add(({ gross_cents }) => gross_cents),
        add(({ package_cents }) => package_cents),
        add(({ coupon_cents }) => coupon_cents),
        add(({ points_cents }) => points_cents),
        add(({ net_cents }) => net_cents),
        add(({ base_cents }) => base_cents),
        add(({ vat_cents }) => vat_cents),
    ];
}

function rateBlock(title: string, rows: readonly StoredRow[]): ReportBlock {
    return tableBlock(title, RATE_COLUMNS, [
        ...perRate(rows).map(([first, own]) => [
            text(partName(first.part)),
            rateCell(first),
            ...amountCells(own),
        ]),
        [text('Samen'), null, ...amountCells(rows)],
    ]);
}

function wayBlock(orders: readonly TaxOrder[]): ReportBlock {
    const perWay = new Map<WayPaid, number>();
    let openCents = 0;
    for (const { money, record, rows } of orders) {
        const netCents = netOf(rows);
        const open = Math.min(
            Math.max(0, moneyForStaff(record.state, money).openCents),
            Math.max(0, netCents),
        );
        const way = wayPaid(record, money);
        openCents += open;
        perWay.set(way, (perWay.get(way) ?? 0) + netCents - open);
    }
    return figuresBlock('Per betaalmethode', [
        ...[...perWay]
            .filter(([, netCents]) => netCents !== 0)
            .map(([way, netCents]) => figure(WAY_NAMES[way], cents(netCents))),
        figure(STILL_OPEN, cents(openCents)),
        figure(
            'Samen',
            cents(orders.reduce((sum, { rows }) => sum + netOf(rows), 0)),
        ),
    ]);
}

function correctionBlock(
    orders: readonly TaxOrder[],
    { from }: Period,
): ReportBlock[] {
    const corrected = orders.filter(({ money }) => {
        const sold = firstSaleDay(money.ledger);
        return sold !== null && sold < from;
    });
    return corrected.length === 0
        ? []
        : [
              tableBlock(
                  'Correcties na afloop',
                  ['Bestelling', 'Btw-dag', 'Soort', 'Tarief', 'Netto', 'Btw'],
                  corrected.flatMap(({ record, rows }) =>
                      rows.map((row) => [
                          text(`#${record.visible_number}`),
                          day(row.tax_day),
                          text(KIND_NAMES[row.kind]),
                          rateCell(row),
                          cents(row.net_cents),
                          cents(row.vat_cents),
                      ]),
                  ),
              ),
          ];
}

export function checkText({
    differences,
    orders,
    refunds,
    refundsOfDifference,
}: TaxCheck): string {
    if (differences.length > 0) {
        return [
            'Let op: de bedragen kloppen niet met de bestellingen.',
            'Hieronder staat per bestelling wat er afwijkt.',
        ].join(' ');
    }
    const all = refunds + refundsOfDifference;
    return [
        `Klopt: ${orders} ${orders === 1 ? 'bestelling' : 'bestellingen'}`,
        `en ${all} ${all === 1 ? 'terugbetaling' : 'terugbetalingen'}.`,
    ].join(' ');
}

function checkBlocks(
    check: TaxCheck,
    numbers: ReadonlyMap<string, number>,
): ReportBlock[] {
    return [
        textBlock('Controle', checkText(check)),
        ...(check.differences.length === 0
            ? []
            : [
                  tableBlock(
                      'Verschillen',
                      ['Bestelling', 'Wat', 'Hoort te zijn', 'Geboekt'],
                      check.differences.map((difference) => [
                          difference.orderId === null
                              ? null
                              : text(`#${numbers.get(difference.orderId)}`),
                          text(difference.name),
                          cents(difference.expectedCents),
                          cents(difference.foundCents),
                      ]),
                  ),
              ]),
    ];
}

export async function readTax(
    scope: MedusaContainer,
    period: Period,
): Promise<TaxFigures> {
    const ledger = scope.resolve<LedgerService>(LEDGER_MODULE);
    const [rows, sums, refundsOfDifference] = await Promise.all([
        readTaxRows(scope, period),
        ledger.addUpTaxDays(period.from, period.to),
        countDifferenceRefunds(scope, period),
    ]);
    const orders = await readTaxOrders(scope, rows);
    const numbers = new Map(
        orders.map(({ orderId, record }) => [orderId, record.visible_number]),
    );
    const sold = orders.filter(({ rows: own }) =>
        standingRows(own).some(({ kind }) => kind === AmountRowKind.Sale),
    );
    const check: TaxCheck = {
        differences: [
            ...checkSums(rows, sums),
            ...orders.flatMap(({ money, orderId, record }) =>
                checkOrder({ money, orderId, state: record.state }),
            ),
        ],
        orders: orders.length,
        refunds: countRefunds(rows),
        refundsOfDifference,
    };
    const view = buildReport({
        title: TITLE,
        date: DateName.TaxDay,
        period,
        contents: CONTENTS,
        madeAt: new Date(),
        blocks: [
            ...checkBlocks(check, numbers),
            ...RATE_BLOCKS.map(([title, kinds]) =>
                rateBlock(
                    title,
                    rows.filter(({ kind }) => kinds.includes(kind)),
                ),
            ),
            wayBlock(orders),
            figuresBlock('Bestellingen', [
                figure('Bestellingen met een verkoop', count(sold.length)),
                figure(
                    'Terugbetalingen',
                    count(check.refunds + refundsOfDifference),
                ),
                figure(
                    'Waarvan verschil na een wijziging',
                    count(refundsOfDifference),
                ),
            ]),
            ...correctionBlock(orders, period),
        ],
    });
    return { check, numbers, rows, view };
}

export async function readTaxReport(
    scope: MedusaContainer,
    period: Period,
): Promise<ReportView> {
    return (await readTax(scope, period)).view;
}
