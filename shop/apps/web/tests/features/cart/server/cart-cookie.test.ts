import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    endsSoon,
    forgetCart,
    forgetVisit,
    keepCart,
    keepToldCoupons,
    readCartId,
    readCartOfVisitor,
    readToldCoupons,
    readVisit,
} from '~/features/cart/server/cart-cookie';

import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';

const { readSession, readSettings, store } = vi.hoisted(() => ({
    readSession: vi.fn(),
    readSettings: vi.fn(),
    store: { get: vi.fn(), set: vi.fn() },
}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));
vi.mock('~/server/session', () => ({ readSession }));
vi.mock('~/server/shop', () => ({ readSettings }));

const NOW = Date.UTC(2027, 0, 9) / 1000;
const DAY = 86_400;
const GUARDS = { path: '/', sameSite: 'lax', secure: true };
const CART = { ...GUARDS, httpOnly: true, name: '__Host-mino_cart' };
const COUNT = { ...GUARDS, httpOnly: false, name: 'mino_cart_count' };

beforeEach(() => {
    vi.useFakeTimers({ now: NOW * 1000 });
    readSession.mockResolvedValue(null);
    readSettings.mockResolvedValue({
        ordering: { cartDays: 3, cartDaysAccount: 9 },
    });
});

afterEach(() => {
    vi.resetAllMocks();
    vi.useRealTimers();
});

describe('the cookies of the cart', () => {
    it.each([
        ['a guest', null, 3],
        ['an account', 'token', 9],
    ])('keeps the cart of %s as long as the setting says', async (...row) => {
        const [, session, days] = row;
        readSession.mockResolvedValue(session);
        const keptUntil = await keepCart('cart_1', {
            ...EXAMPLE_CART,
            count: 3,
            mark: 'abc',
        });

        expect(keptUntil).toBe(NOW + days * DAY);
        expect(store.set.mock.calls).toEqual([
            [
                {
                    ...CART,
                    maxAge: days * DAY,
                    value: `cart_1.${keptUntil}`,
                },
            ],
            [{ ...COUNT, maxAge: days * DAY, value: '3.abc' }],
        ]);
    });

    it('reads which cart it is and until when it is kept', async () => {
        store.get.mockReturnValue({ value: `cart_1.${NOW}` });
        expect(await readCartId()).toBe('cart_1');
        expect(await readCartOfVisitor()).toEqual({
            id: 'cart_1',
            keptUntil: NOW,
        });
    });

    it.each([undefined, { value: '' }, { value: 'cart_1' }])(
        'finds no cart in %o',
        async (cookie) => {
            store.get.mockReturnValue(cookie);
            expect(await readCartId()).toBeNull();
        },
    );

    it('is renewed on its last day only', () => {
        const cart = (days: number) => ({
            id: 'cart_1',
            keptUntil: NOW + days * DAY,
        });
        expect(endsSoon(cart(0.5))).toBe(true);
        expect(endsSoon(cart(1.5))).toBe(false);
    });

    it('takes both cookies away', async () => {
        await forgetCart();
        expect(store.set.mock.calls).toEqual([
            [{ ...CART, maxAge: 0, value: '' }],
            [{ ...COUNT, maxAge: 0, value: '' }],
        ]);
    });

    it('knows a visit to the welcome page until it is on a cart', async () => {
        store.get.mockReturnValue({ value: 'visit-0001' });
        expect(await readVisit()).toBe('visit-0001');
        for (const cookie of [undefined, { value: '' }]) {
            store.get.mockReturnValue(cookie);
            expect(await readVisit()).toBeNull();
        }
        await forgetVisit();
        expect(store.set).toHaveBeenCalledExactlyOnceWith({
            ...GUARDS,
            httpOnly: false,
            maxAge: 0,
            name: '__Host-mino_welcome',
            value: '',
        });
    });

    it('remembers for one visit which coupons were told', async () => {
        await keepToldCoupons(['LENTE']);
        const [[told]] = store.set.mock.calls;
        expect(told).toMatchObject({ httpOnly: true, maxAge: 1800 });
        store.get.mockReturnValue(told);
        expect(await readToldCoupons()).toEqual(['LENTE']);
    });

    it.each([undefined, { value: '' }, { value: '{}' }])(
        'finds no told coupon in %o',
        async (cookie) => {
            store.get.mockReturnValue(cookie);
            expect(await readToldCoupons()).toEqual([]);
        },
    );
});
