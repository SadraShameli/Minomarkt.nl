import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../../../../src/api/internal/state/route';

const { withRedis } = vi.hoisted(() => ({ withRedis: vi.fn() }));

vi.mock('../../../../src/environment', () => ({
    readEnvironment: () => ({
        MEDUSA_DATABASE_URL: 'postgres://medusa:invented@127.0.0.1:1/medusa',
    }),
}));

vi.mock('../../../../src/lib/redis', () => ({ withRedis }));

async function ask() {
    const response = {
        json: vi.fn(),
        set: vi.fn().mockReturnThis(),
    };
    await GET(
        {} as MedusaRequest,
        response as unknown as MedusaResponse,
    );
    return response;
}

beforeEach(() => {
    withRedis.mockReset().mockResolvedValue('PONG');
    vi.stubEnv('SHOP_MODE', 'test');
    vi.stubEnv('SHOP_COMMIT', '0123abc');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the state of Medusa', () => {
    it('answers when the database is away', async () => {
        const response = await ask();
        expect(response.json).toHaveBeenCalledWith({
            commit: '0123abc',
            mode: 'test',
            database: false,
            redis: true,
        });
    });

    it('answers when Redis is away', async () => {
        withRedis.mockRejectedValue(new Error('no Redis'));
        const response = await ask();
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ redis: false }),
        );
    });
});
