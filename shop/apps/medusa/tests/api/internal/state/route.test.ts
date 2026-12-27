import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/api/internal/state/route';

const { askStores } = vi.hoisted(() => ({ askStores: vi.fn() }));

vi.mock('~/environment', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    readEnvironment: () => ({
        MEDUSA_DATABASE_URL: 'postgres://medusa:invented@127.0.0.1:1/medusa',
        REDIS_URL: 'redis://127.0.0.1:1',
    }),
}));

vi.mock('@minomarkt/observing/stores', () => ({ askStores }));

async function ask() {
    const response = {
        json: vi.fn(),
        set: vi.fn().mockReturnThis(),
    };
    await GET(
        {} as unknown as MedusaRequest,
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
    it('tells commit, mode and whether its own stores answer', async () => {
        askStores.mockResolvedValue({ database: false, redis: true });
        const response = await ask();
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
