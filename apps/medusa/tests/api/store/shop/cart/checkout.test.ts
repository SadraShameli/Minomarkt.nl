import type { MedusaResponse } from '@medusajs/framework/http';
import { expect, it, vi } from 'vitest';

import { GET as readCheckout } from '~/api/store/shop/cart/[id]/checkout/route';
import { GET as readCart } from '~/api/store/shop/cart/[id]/route';
import type { VisitorRequest } from '~/api/store/shop/visitor';

const { readOwnCheckoutCart } = vi.hoisted(() => ({
    readOwnCheckoutCart: vi.fn(),
}));

vi.mock('~/workflows/cart-reading/read-cart-view', () => ({
    readCartView: vi.fn(),
    readOwnCheckoutCart,
}));
vi.mock('~/workflows/checkout/own-cart', () => ({ requireOwnCart: vi.fn() }));
vi.mock('~/workflows/menu/problem-in-language', () => ({
    problemInLanguage: vi.fn(),
}));
vi.mock('~/workflows/cart/write-notes', () => ({ readNotes: vi.fn() }));
vi.mock('~/workflows/cart/again-when-short', () => ({
    againWhenShort: vi.fn(),
}));

const scope = {};
const ANSWER = { cart: { count: 1 }, pickup: { days: [] } };

function requestOf(customerId?: string): VisitorRequest {
    return {
        auth_context: customerId ? { actor_id: customerId } : undefined,
        locale: 'pl',
        params: { id: 'cart_1' },
        scope,
    } as unknown as VisitorRequest;
}

it.each([
    ['the cart with its times', readCheckout, ANSWER],
    ['the cart alone', readCart, ANSWER.cart],
])('gives the visitor %s, and is never kept', async (_, read, expected) => {
    const json = vi.fn();
    const set = vi.fn(() => ({ json }));
    readOwnCheckoutCart.mockResolvedValue(ANSWER);
    await read(requestOf('cus_1'), { set } as unknown as MedusaResponse);
    expect(readOwnCheckoutCart).toHaveBeenLastCalledWith(
        scope,
        { cartId: 'cart_1', customerId: 'cus_1' },
        'pl',
    );
    expect(set).toHaveBeenCalledWith('cache-control', 'no-store');
    expect(json).toHaveBeenCalledExactlyOnceWith(expected);
});

it.each([readCheckout, readCart])(
    'asks as nobody without a session, and answers nothing when refused',
    async (read) => {
        const json = vi.fn();
        readOwnCheckoutCart.mockRejectedValue(new Error('not_found'));
        await expect(
            read(requestOf(), {
                set: () => ({ json }),
            } as unknown as MedusaResponse),
        ).rejects.toThrow('not_found');
        expect(readOwnCheckoutCart).toHaveBeenLastCalledWith(
            scope,
            { cartId: 'cart_1', customerId: null },
            'pl',
        );
        expect(json).not.toHaveBeenCalled();
    },
);
