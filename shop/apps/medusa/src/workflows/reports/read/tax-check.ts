import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    type AmountRowKind,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { z } from 'zod';

import type { OrderRow } from '../../../modules/orders/history.ts';
import type { StoredRow } from '../../place/write-amount-rows.ts';
import { sharesOf } from '../../refunds/refund-shares.ts';
import {
    moneyForStaff,
    type MoneyRows,
} from '../../staff-orders/read/order-money.ts';
import { CHARGEBACK_KINDS, REFUND_KINDS } from './money-facts.ts';
import type { Period } from './period.ts';

const ENDED_WITHOUT_PICKUP: readonly OrderState[] = [
    OrderState.Cancelled,
    OrderState.NotPickedUp,
];

const ACCEPTED: readonly RefundState[] = [
    RefundState.AtMollie,
    RefundState.Done,
];

const NOT_ACCEPTED_YET: readonly RefundState[] = [
    RefundState.Requested,
    RefundState.Waiting,
];

const SUMS_PER_ORDER = `
    select "order_id",
        sum("net_cents")::int as "net_cents",
        sum("base_cents")::int as "base_cents",
        sum("vat_cents")::int as "vat_cents"
    from "amount_row"
    where "tax_day" between ? and ? and "deleted_at" is null
    group by "order_id"`;

const Sums = z.object({
    rows: z.array(
        z.object({
            order_id: z.string(),
            net_cents: z.number(),
            base_cents: z.number(),
            vat_cents: z.number(),
        }),
    ),
});

export const CheckedAmount = {
    Added: 'Optellen van de bedragen',
    Cost: 'Wat de bestelling kost',
    CostVat: 'Btw van de bestelling',
    Kept: 'Wat er echt is ontvangen',
    Refunded: 'Wat er is terugbetaald',
    ChargedBack: 'Wat de bank heeft teruggehaald',
} as const;

export type CheckedAmount =
    (typeof CheckedAmount)[keyof typeof CheckedAmount];

export interface TaxDifference {
    readonly expectedCents: number;
    readonly foundCents: number;
    readonly orderId: string;
    readonly what: CheckedAmount;
}

type SumColumn = 'base_cents' | 'net_cents' | 'vat_cents';

function sumOf(rows: readonly StoredRow[], column: SumColumn): number {
    return rows.reduce((total, row) => total + row[column], 0);
}

function costOf(
    { lines, refunds }: MoneyRows,
    column: 'net' | 'vat',
): number {
    const left = lines.reduce(
        (total, line) =>
            total +
            line[`${column}_cents`] -
            line[`refunded_${column}_cents`],
        0,
    );
    const waiting = refunds
        .filter(({ state }) => NOT_ACCEPTED_YET.includes(state))
        .flatMap(sharesOf)
        .reduce((total, share) => total + share[`${column}Cents`], 0);
    return left + waiting;
}

function promisedDifference({ refunds }: MoneyRows): number {
    return refunds
        .filter(
            ({ purpose, state }) =>
                purpose === RefundPurpose.Difference &&
                NOT_ACCEPTED_YET.includes(state),
        )
        .reduce((total, { amount_cents }) => total + amount_cents, 0);
}

function acceptedRefunds({ online, refunds }: MoneyRows): number {
    const booked = new Set(
        online
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .map(({ id }) => id),
    );
    return refunds
        .filter(
            ({ cash_payment_id, mollie_payment_id, purpose, state }) =>
                purpose === RefundPurpose.Order &&
                ACCEPTED.includes(state) &&
                (cash_payment_id !== null ||
                    booked.has(mollie_payment_id ?? '')),
        )
        .reduce((total, { amount_cents }) => total + amount_cents, 0);
}

export function checkSources(
    { order_id: orderId, state }: Pick<OrderRow, 'order_id' | 'state'>,
    money: MoneyRows,
): TaxDifference[] {
    const { chargebacks, ledger } = money;
    const ofKinds = (kinds: readonly AmountRowKind[]): StoredRow[] =>
        ledger.filter(({ kind }) => kinds.includes(kind));
    const withoutBank = ledger.filter(
        ({ kind }) => !CHARGEBACK_KINDS.includes(kind),
    );
    const compare = (
        what: CheckedAmount,
        expectedCents: number,
        foundCents: number,
    ): TaxDifference => ({ expectedCents, foundCents, orderId, what });
    const refunded = compare(
        CheckedAmount.Refunded,
        0 - acceptedRefunds(money),
        sumOf(ofKinds(REFUND_KINDS), 'net_cents'),
    );
    if (ENDED_WITHOUT_PICKUP.includes(state)) {
        const { backCents, paidCents } = moneyForStaff(state, money);
        return [
            compare(
                CheckedAmount.Kept,
                paidCents - backCents - promisedDifference(money),
                sumOf(ledger, 'net_cents'),
            ),
            refunded,
        ];
    }
    const costCents = costOf(money, 'net');
    const byBank = chargebacks
        .filter(({ reversed_on }) => reversed_on === null)
        .reduce((total, { amount_cents }) => total + amount_cents, 0);
    return [
        compare(
            CheckedAmount.Cost,
            costCents,
            sumOf(withoutBank, 'net_cents'),
        ),
        compare(
            CheckedAmount.CostVat,
            costOf(money, 'vat'),
            sumOf(withoutBank, 'vat_cents'),
        ),
        refunded,
        compare(
            CheckedAmount.ChargedBack,
            0 - Math.min(byBank, Math.max(0, costCents)),
            sumOf(ofKinds(CHARGEBACK_KINDS), 'net_cents'),
        ),
    ];
}

export async function checkSums(
    scope: MedusaContainer,
    { from, to }: Period,
    rows: readonly StoredRow[],
): Promise<TaxDifference[]> {
    const found: unknown = await scope
        .resolve(ContainerRegistrationKeys.PG_CONNECTION)
        .raw(SUMS_PER_ORDER, [from, to]);
    const inDatabase = new Map(
        Sums.parse(found).rows.map((row) => [row.order_id, row]),
    );
    const inCode = Map.groupBy(rows, ({ order_id }) => order_id);
    const orderIds = new Set([...inCode.keys(), ...inDatabase.keys()]);
    const columns: readonly SumColumn[] = [
        'net_cents',
        'base_cents',
        'vat_cents',
    ];
    return [...orderIds].flatMap((orderId) =>
        columns.map((column) => ({
            expectedCents: inDatabase.get(orderId)?.[column] ?? 0,
            foundCents: sumOf(inCode.get(orderId) ?? [], column),
            orderId,
            what: CheckedAmount.Added,
        })),
    );
}

export function isDifferent({
    expectedCents,
    foundCents,
}: TaxDifference): boolean {
    return expectedCents !== foundCents;
}
