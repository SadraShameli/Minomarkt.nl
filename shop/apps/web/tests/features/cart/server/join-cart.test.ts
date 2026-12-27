import type { CartView } from '@minomarkt/shared/shapes/cart';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { joinCart } from '~/features/cart/server/join-cart';

import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';

const { cookie, shop } = vi.hoisted(() => ({
    cookie: {
        forgetCart: vi.fn(),
        keepCart: vi.fn(),
        keepToldCoupons: vi.fn(),
        readCartId: vi.fn(),
    },
    shop: { joinCarts: vi.fn(), makeCart: vi.fn() },
}));

vi.mock('~/features/cart/server/cart-cookie', () => cookie);
vi.mock('~/server/shop', () => shop);

const BUSY = { code: 'busy', values: {} };
const NOT_FOUND = { code: 'not_found', values: {} };

function answerWith(changes: Partial<CartView> = {}) {
    return { cart: { ...EXAMPLE_CART, ...changes }, cartId: 'cart_account' };
}

beforeEach(() => {
    vi.resetAllMocks();
    cookie.readCartId.mockResolvedValue('cart_guest');
});

describe('joining the cart at sign-in', () => {
    it('goes on with the cart of the account', async () => {
        const answer = answerWith();
        shop.joinCarts.mockResolvedValue(answer);
        expect(await joinCart()).toEqual([]);
        expect(shop.joinCarts.mock.calls[0]?.[0]).toBe('cart_guest');
        expect(cookie.keepCart).toHaveBeenCalledExactlyOnceWith(
            'cart_account',
            answer.cart,
        );
        expect(shop.makeCart).not.toHaveBeenCalled();
    });

    it('asks again with the same key when there is no answer', async () => {
        shop.joinCarts
            .mockResolvedValueOnce(BUSY)
            .mockResolvedValueOnce(answerWith());
        await joinCart();
        const [first, second] = shop.joinCarts.mock.calls;
        expect(second?.[1]).toEqual(first?.[1]);
        expect(cookie.keepCart).toHaveBeenCalledOnce();
    });

    it('leaves the cart of the guest when it cannot be joined', async () => {
        shop.joinCarts.mockResolvedValue(BUSY);
        expect(await joinCart()).toEqual([]);
        expect(cookie.keepCart).not.toHaveBeenCalled();
        expect(cookie.forgetCart).not.toHaveBeenCalled();
    });

    it('takes the cart of the account when the other is gone', async () => {
        shop.joinCarts.mockResolvedValue(NOT_FOUND);
        shop.makeCart.mockResolvedValue(answerWith());
        await joinCart();
        expect(cookie.forgetCart).toHaveBeenCalledOnce();
        expect(cookie.keepCart).toHaveBeenCalledOnce();
    });

    it('keeps no cookie for an empty cart', async () => {
        cookie.readCartId.mockResolvedValue(null);
        shop.makeCart.mockResolvedValue(answerWith({ count: 0 }));
        await joinCart();
        expect(cookie.keepCart).not.toHaveBeenCalled();
    });

    it('tells which coupon went and which limit was passed', async () => {
        shop.joinCarts.mockResolvedValue(
            answerWith({
                changes: [
                    {
                        name: 'LENTE',
                        problem: {
                            code: 'coupon_stands_alone',
                            values: { code: 'ZOMER' },
                        },
                        subject: 'coupon',
                    },
                ],
                problems: [
                    { code: 'too_many_items', values: { maximum: 100 } },
                ],
            }),
        );
        expect(await joinCart()).toEqual([
            'Kortingscode "LENTE" is uit je winkelmandje gehaald: kortingscode "ZOMER" werkt niet samen met een andere kortingscode.',
            'Maximaal 100 producten per bestelling. Elk gerecht in een pakket telt mee.',
        ]);
        expect(cookie.keepToldCoupons).toHaveBeenCalledExactlyOnceWith([
            'LENTE',
        ]);
    });
});
