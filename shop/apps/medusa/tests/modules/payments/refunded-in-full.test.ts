import { RefundState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { ordersRefundedInFull } from '../../../src/modules/payments/refunded-in-full.ts';

type Refund = Parameters<typeof ordersRefundedInFull>[1][number];

const ONLINE = { amount_cents: 1000, id: 'molpay_1', order_id: 'order_1' };
const CASH = { amount_cents: 500, id: 'cashpay_1', order_id: 'order_1' };

function refund(
    id: string,
    amountCents: number,
    changes: Partial<Refund> = {},
): Refund {
    return {
        amount_cents: amountCents,
        cash_payment_id: null,
        id,
        mollie_payment_id: ONLINE.id,
        state: RefundState.AtMollie,
        ...changes,
    };
}

function isFull(
    refunds: readonly Refund[],
    payments = [ONLINE],
    booked: string | null = null,
): boolean {
    return ordersRefundedInFull(payments, refunds, booked).has('order_1');
}

describe('an order that is refunded in full', () => {
    it('has everything back, in one or more refunds', () => {
        expect(isFull([refund('a', 1000)])).toBe(true);
        expect(isFull([refund('a', 400), refund('b', 600)])).toBe(true);
        expect(isFull([refund('a', 400), refund('b', 599)])).toBe(false);
        expect(isFull([])).toBe(false);
    });

    it('needs every payment back', () => {
        const online = refund('a', 1000);
        const cash = refund('b', 500, {
            cash_payment_id: CASH.id,
            mollie_payment_id: null,
            state: RefundState.Done,
        });
        expect(isFull([online], [ONLINE, CASH])).toBe(false);
        expect(isFull([online, cash], [ONLINE, CASH])).toBe(true);
    });

    it('counts the refund at hand, unless it failed', () => {
        const waiting = refund('a', 1000, { state: RefundState.Requested });
        expect(isFull([waiting])).toBe(false);
        expect(isFull([waiting], [ONLINE], 'a')).toBe(true);
        const failed = { ...waiting, state: RefundState.Failed };
        expect(isFull([failed], [ONLINE], 'a')).toBe(false);
    });

    it('leaves out a second payment that went back by itself', () => {
        expect(
            isFull([refund('a', 1000, { mollie_payment_id: 'molpay_2' })]),
        ).toBe(false);
    });
});
