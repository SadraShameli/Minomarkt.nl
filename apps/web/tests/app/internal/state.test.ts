import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GET as alive } from '~/app/internal/alive/route';
import { GET as state } from '~/app/internal/state/route';

const { getPayload } = vi.hoisted(() => ({ getPayload: vi.fn() }));

vi.mock('payload', () => ({ getPayload }));
vi.mock('~/payload.config', () => ({ default: {} }));
vi.mock('next/server', () => ({ connection: () => Promise.resolve() }));

vi.mock('~/environment', () => ({
    environment: {
        PAYLOAD_DATABASE_URL: 'postgres://payload:invented@127.0.0.1:1/payload',
        REDIS_URL: 'redis://127.0.0.1:1',
    },
}));

beforeEach(() => {
    getPayload.mockRejectedValue(new Error('No database'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
});

describe('without database and Redis', () => {
    it('is still alive', () => {
        expect(alive().status).toBe(200);
    });

    it('says in the state that both are away', async () => {
        vi.stubEnv('SHOP_MODE', 'live');
        vi.stubEnv('SHOP_COMMIT', '0123abc');
        const answer = await state();
        expect(answer.status).toBe(200);
        expect(answer.headers.get('cache-control')).toBe('no-store');
        expect(await answer.json()).toEqual({
            commit: '0123abc',
            mode: 'live',
            database: false,
            redis: false,
        });
    });
});

it('starts the clock for planned pages', async () => {
    getPayload.mockResolvedValue({});
    await state();
    expect(getPayload).toHaveBeenCalledWith({ config: {}, cron: true });
});
