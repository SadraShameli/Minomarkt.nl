import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readWholeCart } from '~/workflows/cart-reading/read-whole-cart';

const { execute, readCart } = vi.hoisted(() => ({
    execute: vi.fn(),
    readCart: vi.fn(),
}));

vi.mock('~/workflows/cart/read-cart', () => ({ readCart }));

const CART = 'cart_1';
const WHOLE = { id: CART, lines: [{ vatRate: 9 }, { vatRate: 21 }] };
const HALF = { id: CART, lines: [{ vatRate: 9 }, { vatRate: null }] };

const scope = {
    resolve: () => ({ execute }),
} as unknown as MedusaContainer;

describe('a cart that is read while somebody changes it', () => {
    beforeEach(() => {
        execute.mockReset();
        readCart.mockReset();
        execute.mockImplementation((_id: string, work: () => unknown) =>
            work(),
        );
    });

    it('takes no lock when it is whole', async () => {
        readCart.mockResolvedValue(WHOLE);
        await expect(readWholeCart(scope, CART)).resolves.toBe(WHOLE);
        expect(execute).not.toHaveBeenCalled();
    });

    it('is read again after the change when a dish has no VAT yet', async () => {
        readCart.mockResolvedValueOnce(HALF).mockResolvedValueOnce(WHOLE);
        await expect(readWholeCart(scope, CART)).resolves.toBe(WHOLE);
        expect(execute).toHaveBeenCalledExactlyOnceWith(
            CART,
            expect.any(Function),
            expect.any(Object),
        );
    });

    it('takes no lock for who may not see it', async () => {
        readCart.mockResolvedValue(HALF);
        const check = () => {
            throw new Error('not_found');
        };
        await expect(readWholeCart(scope, CART, check)).rejects.toThrow(
            'not_found',
        );
        expect(execute).not.toHaveBeenCalled();
    });

    it('is judged again after the change', async () => {
        readCart.mockResolvedValueOnce(HALF).mockResolvedValueOnce(WHOLE);
        const check = vi.fn();
        await readWholeCart(scope, CART, check);
        expect(check.mock.calls).toEqual([[HALF], [WHOLE]]);
    });
});
