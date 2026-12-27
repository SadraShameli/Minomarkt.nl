import { EXAMPLE_CART } from '@minomarkt/web/tests/features/checkout/example-cart';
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

const { store } = vi.hoisted(() => ({
    store: { get: vi.fn(), set: vi.fn<(cookie: object) => void>() },
}));

vi.mock('next/headers', () => ({ cookies: () => Promise.resolve(store) }));

const NOW = Date.UTC(2027, 0, 9) / 1000;
const DAY = 86_400;
const GUARDS = { path: '/', sameSite: 'lax', secure: true };
const CART = { ...GUARDS, httpOnly: true, name: '__Host-mino_cart' };
const TOLD = { ...CART, name: '__Host-mino_told_coupons' };
const COUNT = { ...GUARDS, httpOnly: false, name: 'mino_cart_size' };

beforeEach(() => {
    vi.useFakeTimers({ now: NOW * 1000 });
});

afterEach(() => {
    vi.resetAllMocks();
    vi.useRealTimers();
});

describe('the cookies of the cart', () => {
    it('keeps the cart exactly until the end that Medusa gave', async () => {
        const cart = { ...EXAMPLE_CART, count: 3, mark: 'abc' };
        const end = NOW + 3 * DAY;
        const keptUntil = new Date(end * 1000).toISOString();
        expect(await keepCart('cart_1', { ...cart, keptUntil })).toBe(end);
        expect(store.set.mock.calls).toEqual([
            [{ ...CART, maxAge: 3 * DAY, value: `cart_1.${end}` }],
            [{ ...COUNT, maxAge: 3 * DAY, value: '3.abc' }],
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
            keptUntil: new Date((NOW + days * DAY) * 1000).toISOString(),
        });
        expect(endsSoon(cart(0.5))).toBe(true);
        expect(endsSoon(cart(1.5))).toBe(false);
    });

    it('goes with its number and the coupons that were told', async () => {
        await forgetCart();
        expect(store.set.mock.calls).toEqual([
            [{ ...CART, maxAge: 0, value: '' }],
            [{ ...COUNT, maxAge: 0, value: '' }],
            [{ ...TOLD, maxAge: 0, value: '' }],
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
        const [told] = store.set.mock.lastCall ?? [];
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
