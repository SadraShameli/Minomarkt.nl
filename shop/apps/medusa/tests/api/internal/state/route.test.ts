import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../../../../src/api/internal/state/route';

const { SITE_KEY, withRedis } = vi.hoisted(() => ({
    SITE_KEY: 'invented-key-with-enough-characters',
    withRedis: vi.fn(),
}));

vi.mock('../../../../src/environment', () => ({
    readEnvironment: () => ({
        MEDUSA_DATABASE_URL: 'postgres://medusa:invented@127.0.0.1:1/medusa',
        SITE_KEY,
    }),
}));

vi.mock('../../../../src/lib/redis', () => ({ withRedis }));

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
    withRedis.mockReset().mockResolvedValue('PONG');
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
            expect(withRedis).not.toHaveBeenCalled();
        },
    );

    it('answers when the database is away', async () => {
        const response = await ask(SITE_KEY);
        expect(response.json).toHaveBeenCalledWith({
            commit: '0123abc',
            mode: 'test',
            database: false,
            redis: true,
        });
    });

    it('answers when Redis is away', async () => {
        withRedis.mockRejectedValue(new Error('no Redis'));
        const response = await ask(SITE_KEY);
        expect(response.json).toHaveBeenCalledWith(
            expect.objectContaining({ redis: false }),
        );
    });
});
