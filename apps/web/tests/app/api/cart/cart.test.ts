import { ProblemCode } from '@minomarkt/shared/problems';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as readPickupTimes } from '~/app/api/cart/pickup/route';
import { GET as readCart } from '~/app/api/cart/route';
import { ownerOfPage } from '~/server/owner-of-page';

const { readCartAgain, readCartId, readPickup } = vi.hoisted(() => ({
    readCartAgain: vi.fn(),
    readCartId: vi.fn(),
    readPickup: vi.fn(),
}));

vi.mock('~/features/cart/server/cart-calls', () => ({ readCartAgain }));
vi.mock('~/features/cart/server/cart-cookie', () => ({ readCartId }));
vi.mock('~/server/shop', () => ({ readPickup }));

const BUSY = { code: ProblemCode.Busy, values: {} };
const EMPTY = { kept: null, problem: null };

function asked(headers: Record<string, string> = {}): NextRequest {
    return new NextRequest('https://shop.example.test/api/cart', { headers });
}

beforeEach(() => {
    readCartAgain.mockReset().mockResolvedValue(EMPTY);
    readCartId.mockReset().mockResolvedValue('cart_1');
    readPickup.mockReset().mockResolvedValue({ days: [] });
});

describe('the cart now', () => {
    it('is never kept, also when there is none', async () => {
        const response = await readCart(asked());
        expect(response.headers.get('cache-control')).toBe('no-store');
        await expect(response.json()).resolves.toEqual(EMPTY);
    });

    it('is read for the customer of the page', async () => {
        const owners: (string | null)[] = [];
        readCartAgain.mockImplementation(async () => {
            owners.push(ownerOfPage());
            return EMPTY;
        });
        await readCart(asked({ 'x-page-person': 'cus_1' }));
        await readCart(asked());
        expect(owners).toEqual(['cus_1', null]);
    });

    it('is no answer when the shop is silent', async () => {
        readCartAgain.mockResolvedValue({ kept: undefined, problem: BUSY });
        expect((await readCart(asked())).status).toBe(503);
    });
});

describe('the pickup times now', () => {
    it('are those of the cart in the cookie', async () => {
        const response = await readPickupTimes(asked());
        expect(readPickup).toHaveBeenCalledExactlyOnceWith('cart_1');
        expect(response.headers.get('cache-control')).toBe('no-store');
    });

    it('are not asked without a cart', async () => {
        readCartId.mockResolvedValue(null);
        expect((await readPickupTimes(asked())).status).toBe(503);
        expect(readPickup).not.toHaveBeenCalled();
    });
});
