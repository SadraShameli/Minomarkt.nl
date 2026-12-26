import { ProblemCode } from '@minomarkt/shared/problems';
import { PayMethod, WayToPay } from '@minomarkt/shared/values/order';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    measureAnswer,
    measureRefusal,
    measureSentOrder,
} from '~/features/checkout/measure-checkout';

import { EXAMPLE_CART } from './example-cart';

const { measureAddPaymentInfo, measureCheckoutRejected } = vi.hoisted(() => ({
    measureAddPaymentInfo: vi.fn(),
    measureCheckoutRejected: vi.fn(),
}));

vi.mock('~/features/measuring', () => ({
    measureAddPaymentInfo,
    measureCheckoutRejected,
}));

const FULL = {
    code: ProblemCode.TimeFull,
    values: { day: '2027-01-13', end: '18:15', start: '18:00' },
} as const;

afterEach(() => {
    vi.clearAllMocks();
});

describe('events of the checkout', () => {
    it('tells the way to pay when the order is sent', () => {
        const chosen = { method: PayMethod.Ideal, way: WayToPay.Online };
        measureSentOrder(EXAMPLE_CART, chosen);
        expect(measureAddPaymentInfo).toHaveBeenCalledWith(
            EXAMPLE_CART,
            chosen,
        );
        measureSentOrder(EXAMPLE_CART, null);
        expect(measureAddPaymentInfo).toHaveBeenCalledOnce();
    });

    it('tells each refusal of the shop once', () => {
        measureAnswer({ kept: undefined, problem: FULL });
        expect(measureCheckoutRejected.mock.calls).toEqual([[FULL]]);
        measureAnswer(null);
        expect(measureCheckoutRejected).toHaveBeenLastCalledWith(null);
    });

    it('tells nothing for an order that was placed', () => {
        measureAnswer({
            placed: {
                address: '/afrekenen/order-received/1/',
                number: '1',
                orderId: 'order_1',
                payAddress: null,
            },
        });
        measureRefusal({
            code: ProblemCode.CartAlreadyOrdered,
            values: { address: '/afrekenen/order-received/1/' },
        });
        expect(measureCheckoutRejected).not.toHaveBeenCalled();
    });
});
