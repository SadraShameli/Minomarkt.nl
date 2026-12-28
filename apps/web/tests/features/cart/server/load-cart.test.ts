import { ProblemCode } from '@minomarkt/shared/problems';
import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
import { EXAMPLE_PICKUP } from '@minomarkt/web/tests/features/checkout/example-pickup';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { loadCheckout } from '~/features/cart/server/load-cart';

const { cookie, shop } = vi.hoisted(() => ({
    cookie: { readCartOfVisitor: vi.fn(), readVisit: vi.fn() },
    shop: {
        readCart: vi.fn(),
        readCheckoutCart: vi.fn(),
        rememberWelcome: vi.fn(),
    },
}));

vi.mock('~/features/cart/server/cart-cookie', () => cookie);
vi.mock('~/server/shop', () => shop);

const ORDERED = {
    code: ProblemCode.CartAlreadyOrdered,
    values: { address: '/afrekenen/bestelling-ontvangen/1042/?code=secret' },
};
const BUSY = { code: ProblemCode.Busy, values: {} };

beforeEach(() => {
    vi.resetAllMocks();
    cookie.readCartOfVisitor.mockResolvedValue({ id: 'cart_1', keptUntil: 1 });
    cookie.readVisit.mockResolvedValue(null);
    shop.readCheckoutCart.mockResolvedValue({
        cart: EXAMPLE_CART,
        pickup: EXAMPLE_PICKUP,
    });
});

describe('the cart for the checkout', () => {
    it('comes with its times in one question', async () => {
        await expect(loadCheckout()).resolves.toEqual({
            loaded: {
                kept: { cart: EXAMPLE_CART, keptUntil: 1 },
                problem: null,
            },
            pickup: EXAMPLE_PICKUP,
        });
        expect(shop.readCheckoutCart).toHaveBeenCalledExactlyOnceWith('cart_1');
        expect(shop.readCart).not.toHaveBeenCalled();
    });

    it('has the welcome offer of this visit first', async () => {
        cookie.readVisit.mockResolvedValue('visit-0001');
        shop.rememberWelcome.mockResolvedValue(EXAMPLE_CART);
        await loadCheckout();
        expect(shop.rememberWelcome).toHaveBeenCalledWith('cart_1', {
            key: 'visit-0001',
        });
        expect(shop.rememberWelcome).toHaveBeenCalledBefore(
            shop.readCheckoutCart,
        );
    });

    it.each([
        ['is gone', { code: ProblemCode.NotFound, values: {} }, null, null],
        ['was ordered', ORDERED, null, ORDERED],
        ['gave no answer', BUSY, undefined, BUSY],
    ])('that %s has no times', async (_, answer, kept, problem) => {
        shop.readCheckoutCart.mockResolvedValue(answer);
        await expect(loadCheckout()).resolves.toEqual({
            loaded: { kept, problem },
            pickup: null,
        });
    });

    it('asks nothing without a cart', async () => {
        cookie.readCartOfVisitor.mockResolvedValue(null);
        await expect(loadCheckout()).resolves.toEqual({
            loaded: { kept: null, problem: null },
            pickup: null,
        });
        expect(shop.readCheckoutCart).not.toHaveBeenCalled();
    });
});
