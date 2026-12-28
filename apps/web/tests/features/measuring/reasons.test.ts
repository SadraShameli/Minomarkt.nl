import { ProblemCode } from '@minomarkt/shared/problems';
import { PaymentType, RejectReason } from '@minomarkt/shared/values/measuring';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { paymentTypeOf, rejectReasonOf } from '~/features/measuring/reasons';

const KNOWN: Readonly<Partial<Record<ProblemCode, RejectReason>>> = {
    ordering_off: 'shopping_disabled',
    time_missing: 'pickup_slot_missing',
    no_time_left: 'pickup_slot_missing',
    time_full: 'pickup_slot_full',
    time_not_offered: 'pickup_slot_not_offered',
    day_closed: 'pickup_slot_not_offered',
    time_invalid: 'pickup_slot_invalid',
    pickup_not_confirmed: 'pickup_ack_missing',
    invalid_phone: 'invalid_phone',
    too_many_items: 'order_limit',
    too_many_of_dish: 'order_limit',
    too_heavy: 'order_limit',
    preorder_other_day: 'preorder_cart_issue',
    preorder_too_late: 'preorder_cart_issue',
    too_many_attempts: 'rate_limited',
    coupon_used: 'coupon_usage_limit',
    details_missing: 'field_invalid',
    invalid_email: 'field_invalid',
};

describe('the reason of a refusal', () => {
    it.each(Object.values(ProblemCode))('knows %s', (code) => {
        expect(rejectReasonOf({ code })).toBe(
            KNOWN[code] ?? RejectReason.Other,
        );
    });

    it('is other without an answer', () => {
        expect(rejectReasonOf(null)).toBe(RejectReason.Other);
    });
});

describe('the way of paying', () => {
    it.each([
        [PayMethod.Ideal, 'mollie_wc_gateway_ideal'],
        [PayMethod.CreditCard, 'mollie_wc_gateway_creditcard'],
        [PayMethod.Bancontact, 'mollie_wc_gateway_bancontact'],
        [PayMethod.ApplePay, 'mollie_wc_gateway_applepay'],
        [PayMethod.GooglePay, 'mollie_wc_gateway_googlepay'],
        [PayMethod.PayPal, 'mollie_wc_gateway_paypal'],
    ])('names %s as today', (method, type) => {
        expect(paymentTypeOf({ way: WayToPay.Online, method })).toBe(type);
    });

    it('names cash as today', () => {
        expect(paymentTypeOf({ way: WayToPay.Cash })).toBe(PaymentType.Cash);
    });
});
