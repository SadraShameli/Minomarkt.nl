import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from '~/app/api/shop-check/route';

const KEY = 'invented-key-of-at-least-32-signs-long';

const { readShopCheck } = vi.hoisted(() => ({ readShopCheck: vi.fn() }));

vi.mock('~/environment', () => ({
    environment: { SHOP_CHECK_KEY: 'invented-key-of-at-least-32-signs-long' },
}));
vi.mock('~/server/shop', () => ({ readShopCheck }));

function ask(key?: string): Promise<Response> {
    return GET(
        new Request('https://shop.example.test/api/shop-check', {
            headers: key === undefined ? {} : { 'x-check-key': key },
        }),
    );
}

beforeEach(() => {
    readShopCheck.mockReset();
});

it.each([undefined, '', 'wrong'])('answers 404 for the key %s', async (key) => {
    expect((await ask(key)).status).toBe(404);
    expect(readShopCheck).not.toHaveBeenCalled();
});

it('passes on a good state', async () => {
    const check = { parts: { menu: 'good' }, shop: 'good' };
    readShopCheck.mockResolvedValue(check);
    const answer = await ask(KEY);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    expect(await answer.json()).toEqual(check);
});

it('answers 503 when a part is not good', async () => {
    readShopCheck.mockResolvedValue({
        parts: { menu: 'not good' },
        shop: 'not good',
    });
    expect((await ask(KEY)).status).toBe(503);
});

it('answers 503 when Medusa is silent', async () => {
    readShopCheck.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
    const answer = await ask(KEY);
    expect(answer.status).toBe(503);
    expect(await answer.json()).toEqual({ parts: {}, shop: 'not good' });
});
