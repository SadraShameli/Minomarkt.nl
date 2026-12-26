import type { Day } from '@minomarkt/shared/shapes/basics';
import {
    AmountRowKind,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';

import type { KindSum } from '../../../modules/ledger/service.ts';
import type { StoredRow } from '../../place/write-amount-rows.ts';
import { sharesOf } from '../../refunds/refund-shares.ts';
import {
    moneyForStaff,
    type MoneyRows,
} from '../../staff-orders/read/order-money.ts';
import { netOf, REFUND_KINDS } from './money-facts.ts';

export const TaxCheckName = {
    Sum: 'Optelling van de periode',
    Net: 'Bedrag van de bestelling',
    Vat: 'Btw van de bestelling',
    Kept: 'Geld dat is gebleven',
    Refunds: 'Terugbetalingen',
} as const;

export type TaxCheckName = (typeof TaxCheckName)[keyof typeof TaxCheckName];

export interface TaxDifference {
    readonly expectedCents: number;
    readonly foundCents: number;
    readonly name: TaxCheckName;
    readonly orderId: string | null;
}

export interface OrderToCheck {
    readonly money: MoneyRows;
    readonly orderId: string;
    readonly state: OrderState;
}

const ENDED_WITHOUT_PICKUP: readonly OrderState[] = [
    OrderState.Cancelled,
    OrderState.NotPickedUp,
];

const ACCEPTED: readonly RefundState[] = [
    RefundState.AtMollie,
    RefundState.Done,
];

const ON_THE_WAY: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

function add<Row>(
    rows: readonly Row[],
    centsOf: (row: Row) => number,
): number {
    return rows.reduce((total, row) => total + centsOf(row), 0);
}

function differencesOf(
    orderId: string | null,
    checks: readonly (readonly [TaxCheckName, number, number])[],
): TaxDifference[] {
    return checks
        .filter(([, expectedCents, foundCents]) => expectedCents !== foundCents)
        .map(([name, expectedCents, foundCents]) => ({
            expectedCents,
            foundCents,
            name,
            orderId,
        }));
}

function sumKey({
    kind,
    part,
    vatRate,
}: Pick<KindSum, 'kind' | 'part' | 'vatRate'>): string {
    return `${kind}:${part}:${vatRate}`;
}

export function checkSums(
    rows: readonly StoredRow[],
    sums: readonly KindSum[],
): TaxDifference[] {
    const perOrder = [
        ...Map.groupBy(rows, ({ order_id }) => order_id).values(),
    ].flatMap((own) =>
        [
            ...Map.groupBy(own, ({ kind, part, vat_rate }) =>
                sumKey({ kind, part, vatRate: vat_rate }),
            ),
        ].map(([key, group]) => ({
            key,
            netCents: netOf(group),
            vatCents: add(group, ({ vat_cents }) => vat_cents),
        })),
    );
    const keys = new Set([
        ...perOrder.map(({ key }) => key),
        ...sums.map(sumKey),
    ]);
    return [...keys].flatMap((key) => {
        const found = perOrder.filter((row) => row.key === key);
        const wanted = sums.filter((sum) => sumKey(sum) === key);
        return differencesOf(null, [
            [
                TaxCheckName.Sum,
                add(wanted, ({ netCents }) => netCents),
                add(found, ({ netCents }) => netCents),
            ],
            [
                TaxCheckName.Sum,
                add(wanted, ({ vatCents }) => vatCents),
                add(found, ({ vatCents }) => vatCents),
            ],
        ]);
    });
}

export function acceptedRefunds(
    { cash, online, refunds }: MoneyRows,
    purpose: RefundPurpose,
): MoneyRows['refunds'] {
    const ofSale = new Set([
        ...cash.map(({ id }) => id),
        ...online
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .map(({ id }) => id),
    ]);
    return refunds.filter(
        (refund) =>
            refund.purpose === purpose &&
            ACCEPTED.includes(refund.state) &&
            ofSale.has(
                refund.mollie_payment_id ?? refund.cash_payment_id ?? '',
            ),
    );
}

function checkKeptMoney({
    money,
    orderId,
    state,
}: OrderToCheck): TaxDifference[] {
    const { backCents, paidCents } = moneyForStaff(state, money);
    const promisedBack = add(
        money.refunds.filter(
            ({ purpose, state: refundState }) =>
                purpose === RefundPurpose.Difference &&
                ON_THE_WAY.includes(refundState),
        ),
        ({ amount_cents }) => amount_cents,
    );
    return differencesOf(orderId, [
        [
            TaxCheckName.Kept,
            paidCents - backCents - promisedBack,
            netOf(money.ledger),
        ],
    ]);
}

function checkLines({ money, orderId }: OrderToCheck): TaxDifference[] {
    const { chargebacks, ledger, lines, refunds } = money;
    const notYetBack = refunds
        .filter(({ state }) => ON_THE_WAY.includes(state))
        .flatMap(sharesOf);
    const leftCents =
        add(lines, (line) => line.net_cents - line.refunded_net_cents) +
        add(notYetBack, ({ netCents }) => netCents);
    const chargedBackCents = Math.min(
        leftCents,
        add(
            chargebacks.filter(({ reversed_on }) => reversed_on === null),
            ({ amount_cents }) => amount_cents,
        ),
    );
    const vatCents =
        add(lines, (line) => line.vat_cents - line.refunded_vat_cents) +
        add(notYetBack, (share) => share.vatCents);
    return differencesOf(orderId, [
        [TaxCheckName.Net, leftCents - chargedBackCents, netOf(ledger)],
        ...(chargedBackCents === 0
            ? [
                  [
                      TaxCheckName.Vat,
                      vatCents,
                      add(ledger, ({ vat_cents }) => vat_cents),
                  ] as const,
              ]
            : []),
    ]);
}

export function checkOrder(order: OrderToCheck): TaxDifference[] {
    const { money, orderId, state } = order;
    const refundedCents = add(
        acceptedRefunds(money, RefundPurpose.Order),
        ({ amount_cents }) => amount_cents,
    );
    const inRows =
        0 -
        netOf(money.ledger.filter(({ kind }) => REFUND_KINDS.includes(kind)));
    return [
        ...(ENDED_WITHOUT_PICKUP.includes(state)
            ? checkKeptMoney(order)
            : checkLines(order)),
        ...differencesOf(orderId, [
            [TaxCheckName.Refunds, refundedCents, inRows],
        ]),
    ];
}

export function firstSaleDay(ledger: readonly StoredRow[]): Day | null {
    return (
        ledger.find(({ kind }) => kind === AmountRowKind.Sale)?.tax_day ?? null
    );
}
