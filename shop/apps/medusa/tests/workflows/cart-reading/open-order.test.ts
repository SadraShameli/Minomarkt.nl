import { OrderState } from '@minomarkt/shared/values/order';
import { describe, expect, it } from 'vitest';

import { givesCartBack } from '../../../src/workflows/cart-reading/open-order.ts';

const RECEIVED = new Date('2027-01-09T16:30:00.000Z');

describe('the cart of an order that ended', () => {
    it.each([OrderState.CancelRequested, OrderState.Cancelled])(
        'is open again after %s, when the shop never received it',
        (state) => {
            expect(givesCartBack({ received_at: null, state })).toBe(true);
        },
    );

    it('stays closed once the order was received', () => {
        expect(
            givesCartBack({
                received_at: RECEIVED,
                state: OrderState.Cancelled,
            }),
        ).toBe(false);
    });

    it.each([OrderState.WaitingForPayment, OrderState.Received])(
        'is not given back in %s',
        (state) => {
            expect(givesCartBack({ received_at: null, state })).toBe(false);
        },
    );
});
