import { sumOf } from '@minomarkt/money';
import {
    type AmountRowKind,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';

import type { OrderRow } from '~/modules/orders/history';
import type { StoredRow } from '~/workflows/place/write-amount-rows';
import { sharesOf } from '~/workflows/refunds/refund-shares';
import {
    moneyForStaff,
    type MoneyRows,
} from '~/workflows/staff-orders/read/order-money';

import { CHARGEBACK_KINDS, netOf, REFUND_KINDS } from './money-facts.ts';

const ENDED_WITHOUT_PICKUP: ReadonlySet<OrderState> = new Set([
    OrderState.Cancelled,
    OrderState.NotPickedUp,
]);

const ACCEPTED: ReadonlySet<RefundState> = new Set([
    RefundState.AtMollie,
    RefundState.Done,
]);

const NOT_ACCEPTED_YET: ReadonlySet<RefundState> = new Set([
    RefundState.Requested,
    RefundState.Waiting,
]);

export const CheckedAmount = {
    Cost: 'Wat de bestelling kost',
    CostVat: 'Btw van de bestelling',
    Kept: 'Wat er echt is ontvangen',
    Refunded: 'Wat er is terugbetaald',
    ChargedBack: 'Wat de bank heeft teruggehaald',
} as const;

export type CheckedAmount = (typeof CheckedAmount)[keyof typeof CheckedAmount];

export interface TaxDifference {
    readonly expectedCents: number;
    readonly foundCents: number;
    readonly orderId: string;
    readonly what: CheckedAmount;
}

function costOf({ lines, refunds }: MoneyRows, column: 'net' | 'vat'): number {
    const left = sumOf(
        lines,
        (line) => line[`${column}_cents`] - line[`refunded_${column}_cents`],
    );
    const waiting = refunds
        .filter(({ state }) => NOT_ACCEPTED_YET.has(state))
        .flatMap(sharesOf);
    return left + sumOf(waiting, (share) => share[`${column}Cents`]);
}

function promisedDifference({ refunds }: MoneyRows): number {
    return refunds
        .filter(
            ({ purpose, state }) =>
                purpose === RefundPurpose.Difference &&
                NOT_ACCEPTED_YET.has(state),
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
                ACCEPTED.has(state) &&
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
        netOf(ofKinds(REFUND_KINDS)),
    );
    if (ENDED_WITHOUT_PICKUP.has(state)) {
        const { backCents, paidCents } = moneyForStaff(state, money);
        return [
            compare(
                CheckedAmount.Kept,
                paidCents - backCents - promisedDifference(money),
                netOf(ledger),
            ),
            refunded,
        ];
    }
    const costCents = costOf(money, 'net');
    const byBank = chargebacks
        .filter(({ reversed_on }) => reversed_on === null)
        .reduce((total, { amount_cents }) => total + amount_cents, 0);
    return [
        compare(CheckedAmount.Cost, costCents, netOf(withoutBank)),
        compare(
            CheckedAmount.CostVat,
            costOf(money, 'vat'),
            sumOf(withoutBank, ({ vat_cents }) => vat_cents),
        ),
        refunded,
        compare(
            CheckedAmount.ChargedBack,
            0 - Math.min(byBank, Math.max(0, costCents)),
            netOf(ofKinds(CHARGEBACK_KINDS)),
        ),
    ];
}

export function isDifferent({
    expectedCents,
    foundCents,
}: TaxDifference): boolean {
    return expectedCents !== foundCents;
}
