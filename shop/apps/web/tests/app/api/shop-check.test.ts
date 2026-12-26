import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/api/shop-check/route';

const { askStores, environment, readShopCheck } = vi.hoisted(() => ({
    askStores: vi.fn(),
    environment: { SHOP_CHECK_KEY: undefined as string | undefined },
    readShopCheck: vi.fn(),
}));

vi.mock('@minomarkt/observing/stores', () => ({ askStores }));
vi.mock('~/environment', () => ({ environment }));
vi.mock('~/server/shop', () => ({ readShopCheck }));

const KEY = 'an-invented-word-for-this-test-only';

function ask(key?: string): Promise<Response> {
    return GET(
        new Request('https://shop.example.test/api/shop-check', {
            headers: key === undefined ? {} : { 'x-check-key': key },
        }),
    );
}

beforeEach(() => {
    environment.SHOP_CHECK_KEY = KEY;
    askStores.mockReset().mockResolvedValue({ database: true, redis: true });
    readShopCheck.mockReset().mockResolvedValue({ menu: true });
});

describe('the check of the shop', () => {
    it.each([undefined, '', 'wrong'])('hides from the key %s', async (key) => {
        expect((await ask(key)).status).toBe(404);
        expect(readShopCheck).not.toHaveBeenCalled();
    });

    it('is closed in a place without a key', async () => {
        environment.SHOP_CHECK_KEY = undefined;
        expect((await ask(KEY)).status).toBe(404);
    });

    it('says that all is good', async () => {
        const answer = await ask(KEY);
        expect(answer.status).toBe(200);
        expect(await answer.json()).toEqual({
            parts: { content: 'good', medusa: 'good', menu: 'good' },
            shop: 'good',
        });
    });

    it('names the part that is not good', async () => {
        readShopCheck.mockResolvedValue({ menu: true, worker: false });
        const answer = await ask(KEY);
        expect(answer.status).toBe(503);
        expect(await answer.json()).toMatchObject({
            parts: { menu: 'good', worker: 'not good' },
            shop: 'not good',
        });
    });

    it('is not good without Medusa', async () => {
        readShopCheck.mockResolvedValue({ code: 'busy', person: null, values: {} });
        const answer = await ask(KEY);
        expect(answer.status).toBe(503);
        expect(await answer.json()).toMatchObject({
            parts: { medusa: 'not good' },
        });
    });
});
