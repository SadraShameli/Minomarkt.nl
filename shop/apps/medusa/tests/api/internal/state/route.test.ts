import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../../../../src/api/internal/state/route';

const { SITE_KEY, askStores } = vi.hoisted(() => ({
    SITE_KEY: 'invented-key-with-enough-characters',
    askStores: vi.fn(),
}));

vi.mock('../../../../src/environment', () => ({
    readEnvironment: () => ({
        MEDUSA_DATABASE_URL: 'postgres://medusa:invented@127.0.0.1:1/medusa',
        REDIS_URL: 'redis://127.0.0.1:1',
        SITE_KEY,
    }),
}));

vi.mock('@minomarkt/observing/stores', () => ({ askStores }));

async function ask(key?: string) {
    const response = {
        json: vi.fn(),
        sendStatus: vi.fn(),
        set: vi.fn().mockReturnThis(),
    };
    await GET(
        { get: () => key } as unknown as MedusaRequest,
        response as unknown as MedusaResponse,
    );
    return response;
}

beforeEach(() => {
    askStores.mockReset().mockResolvedValue({ database: true, redis: true });
    vi.stubEnv('SHOP_MODE', 'test');
    vi.stubEnv('SHOP_COMMIT', '0123abc');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the state of Medusa', () => {
    it.each([undefined, '', 'wrong'])(
        'tells nothing with the key %s',
        async (key) => {
            const response = await ask(key);
            expect(response.sendStatus).toHaveBeenCalledWith(404);
            expect(response.json).not.toHaveBeenCalled();
            expect(askStores).not.toHaveBeenCalled();
        },
    );

    it('tells commit, mode and whether its own stores answer', async () => {
        askStores.mockResolvedValue({ database: false, redis: true });
        const response = await ask(SITE_KEY);
        expect(askStores).toHaveBeenCalledWith({
            database: 'postgres://medusa:invented@127.0.0.1:1/medusa',
            redis: 'redis://127.0.0.1:1',
        });
        expect(response.json).toHaveBeenCalledWith({
            commit: '0123abc',
            mode: 'test',
            database: false,
            redis: true,
        });
    });
});
