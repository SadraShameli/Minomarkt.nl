import type { MedusaResponse } from '@medusajs/framework/http';
import { expect, it, vi } from 'vitest';

import { GET } from '~/api/store/shop/cart/[id]/checkout/route';
import type { VisitorRequest } from '~/api/store/shop/visitor';

const { readCheckoutCart, requireOwnCart } = vi.hoisted(() => ({
    readCheckoutCart: vi.fn(),
    requireOwnCart: vi.fn(),
}));

vi.mock('~/workflows/cart-reading/read-cart-view', () => ({
    readCartView: vi.fn(),
    readCheckoutCart,
}));
vi.mock('~/workflows/checkout/own-cart', () => ({ requireOwnCart }));
vi.mock('~/workflows/menu/problem-in-language', () => ({
    problemInLanguage: vi.fn(),
}));
vi.mock('~/workflows/cart/write-notes', () => ({ readNotes: vi.fn() }));
vi.mock('~/workflows/cart/again-when-short', () => ({
    againWhenShort: vi.fn(),
}));

const scope = {};
const ANSWER = { cart: { count: 1 }, pickup: { days: [] } };

const request = {
    auth_context: { actor_id: 'cus_1' },
    locale: 'pl',
    params: { id: 'cart_1' },
    scope,
} as unknown as VisitorRequest;

it('gives the cart of the visitor with its times, and is never kept', async () => {
    const json = vi.fn();
    const set = vi.fn(() => ({ json }));
    readCheckoutCart.mockResolvedValue(ANSWER);
    await GET(request, { set } as unknown as MedusaResponse);
    expect(requireOwnCart).toHaveBeenCalledWith(scope, {
        cartId: 'cart_1',
        customerId: 'cus_1',
    });
    expect(readCheckoutCart).toHaveBeenCalledWith(scope, 'cart_1', 'pl');
    expect(set).toHaveBeenCalledWith('cache-control', 'no-store');
    expect(json).toHaveBeenCalledWith(ANSWER);
});

it('gives nothing of the cart of another', async () => {
    readCheckoutCart.mockClear();
    requireOwnCart.mockRejectedValueOnce(new Error('not_found'));
    await expect(GET(request, {} as MedusaResponse)).rejects.toThrow(
        'not_found',
    );
    expect(readCheckoutCart).not.toHaveBeenCalled();
});
