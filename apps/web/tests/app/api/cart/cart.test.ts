import { ProblemCode } from '@minomarkt/shared/problems';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as readCheckout } from '~/app/api/cart/checkout/route';
import { GET as readCart } from '~/app/api/cart/route';
import { ownerOfPage } from '~/server/owner-of-page';

const { loadCheckout, readCartAgain, readCurrentStatus } = vi.hoisted(() => ({
    loadCheckout: vi.fn(),
    readCartAgain: vi.fn(),
    readCurrentStatus: vi.fn(),
}));

vi.mock('~/features/cart/server/cart-calls', () => ({ readCartAgain }));
vi.mock('~/features/cart/server/load-cart', () => ({ loadCheckout }));
vi.mock('~/features/pickup-status/pass-cookie', () => ({
    readPassCode: () => Promise.resolve(null),
}));
vi.mock('~/server/shop', () => ({ readCurrentStatus }));

const BUSY = { code: ProblemCode.Busy, values: {} };
const EMPTY = { kept: null, problem: null };

function asked(headers: Record<string, string> = {}): NextRequest {
    return new NextRequest('https://shop.example.test/api/cart', { headers });
}

beforeEach(() => {
    readCartAgain.mockReset().mockResolvedValue(EMPTY);
    loadCheckout.mockReset().mockResolvedValue({ loaded: EMPTY, pickup: null });
    readCurrentStatus
        .mockReset()
        .mockResolvedValue({ orderingOn: true, reopensAt: null });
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

describe('the checkout now', () => {
    it('is the cart with its times, and never kept', async () => {
        const response = await readCheckout(asked());
        expect(response.headers.get('cache-control')).toBe('no-store');
        await expect(response.json()).resolves.toEqual({
            cart: EMPTY,
            closed: null,
            pickup: null,
        });
    });

    it('says since when ordering is off', async () => {
        const reopensAt = '2027-01-13T11:00:00.000Z';
        readCurrentStatus.mockResolvedValue({ orderingOn: false, reopensAt });
        const answer: unknown = await (await readCheckout(asked())).json();
        expect(answer).toMatchObject({ closed: { reopensAt } });
    });

    it('is no answer when one of the two is silent', async () => {
        readCurrentStatus.mockResolvedValue(BUSY);
        expect((await readCheckout(asked())).status).toBe(503);
        loadCheckout.mockResolvedValue({
            loaded: { kept: undefined, problem: BUSY },
            pickup: null,
        });
        expect((await readCheckout(asked())).status).toBe(503);
    });
});
