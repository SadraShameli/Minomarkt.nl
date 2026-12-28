import {
    leftOfLines,
    sumColumns,
    sumOf,
    withChargedBack,
} from '@minomarkt/money';
import type { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import {
    type AmountRowKind,
    OrderState,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { OPEN_REFUNDS } from '@minomarkt/shared/values/order-steps';

import type { OrderRow } from '~/modules/orders/history';
import { orderedLineOf } from '~/workflows/place/save-line-amounts';
import type { StoredRow } from '~/workflows/place/write-amount-rows';
import { sharesAtBank, sharesOf } from '~/workflows/refunds/refund-shares';
import { returnedCentsOwed } from '~/workflows/refunds/returned-money';
import {
    moneyForStaff,
    type MoneyRows,
} from '~/workflows/staff-orders/read/order-money';

import { CHARGEBACK_KINDS, netOf, REFUND_KINDS } from './money-facts';

const ENDED_WITHOUT_PICKUP: ReadonlySet<OrderState> = new Set([
    OrderState.Cancelled,
    OrderState.NotPickedUp,
]);

const ACCEPTED: ReadonlySet<RefundState> = new Set([
    RefundState.AtMollie,
    RefundState.Done,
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

function leftOnOrder({ chargebacks, lines }: MoneyRows): LineAmounts[] {
    return leftOfLines(
        withChargedBack(lines.map(orderedLineOf), sharesAtBank(chargebacks)),
    );
}

function onTheWay({ refunds }: MoneyRows): LineAmounts[] {
    return refunds
        .filter(({ state }) => OPEN_REFUNDS.includes(state))
        .flatMap(sharesOf);
}

function bookedPayments({ online }: MoneyRows): ReadonlySet<string> {
    return new Set(
        online
            .filter(({ outcome }) => outcome === PaymentOutcome.Booked)
            .map(({ id }) => id),
    );
}

function takenByBank(money: MoneyRows, mostCents: number): number {
    const booked = bookedPayments(money);
    const atBank = money.chargebacks.filter(
        ({ mollie_payment_id, reversed_on }) =>
            reversed_on === null && booked.has(mollie_payment_id),
    );
    const withoutShares = sumOf(
        atBank.filter(({ lines }) => lines === null),
        ({ amount_cents }) => amount_cents,
    );
    return (
        sumColumns(sharesAtBank(atBank)).netCents +
        Math.max(0, Math.min(withoutShares, mostCents))
    );
}

function promisedDifference({ refunds }: MoneyRows): number {
    return refunds
        .filter(
            ({ purpose, state }) =>
                purpose === RefundPurpose.Difference &&
                OPEN_REFUNDS.includes(state),
        )
        .reduce((total, { amount_cents }) => total + amount_cents, 0);
}

function acceptedRefunds(money: MoneyRows): number {
    const booked = bookedPayments(money);
    return money.refunds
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
    const { ledger } = money;
    const ofKinds = (kinds: readonly AmountRowKind[]): StoredRow[] =>
        ledger.filter(({ kind }) => kinds.includes(kind));
    const bankRows = ofKinds(CHARGEBACK_KINDS);
    const left = leftOnOrder(money);
    const byBankCents = takenByBank(
        money,
        Math.min(sumColumns(left).netCents, netOf(ledger) - netOf(bankRows)),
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
        const { paidCents, refundedCents } = moneyForStaff(state, money);
        return [
            compare(
                CheckedAmount.Kept,
                paidCents -
                    refundedCents -
                    byBankCents -
                    promisedDifference(money) -
                    returnedCentsOwed(money),
                netOf(ledger),
            ),
            refunded,
        ];
    }
    const { netCents, vatCents } = sumColumns([...left, ...onTheWay(money)]);
    return [
        compare(CheckedAmount.Cost, netCents, netOf(ledger)),
        compare(
            CheckedAmount.CostVat,
            vatCents,
            sumOf(ledger, ({ vat_cents }) => vat_cents),
        ),
        refunded,
        compare(CheckedAmount.ChargedBack, 0 - byBankCents, netOf(bankRows)),
    ];
}

export function isDifferent({
    expectedCents,
    foundCents,
}: TaxDifference): boolean {
    return expectedCents !== foundCents;
}
