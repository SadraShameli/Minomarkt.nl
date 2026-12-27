import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import writeWorkerState, { config, WORKER_STATE } from '~/jobs/worker-state';

const { set, writeErrorSettings } = vi.hoisted(() => ({
    set: vi.fn<(key: string, text: string, ...end: unknown[]) => unknown>(),
    writeErrorSettings: vi.fn(),
}));

vi.mock('~/lib/redis', () => ({
    withRedis: (work: (redis: unknown) => unknown) => work({ set }),
}));

vi.mock('~/workflows/running/write-error-settings', () => ({
    writeErrorSettings,
}));

beforeEach(() => {
    writeErrorSettings.mockReset().mockResolvedValue(undefined);
    set.mockReset().mockResolvedValue('OK');
    vi.stubEnv('SHOP_MODE', 'live');
    vi.stubEnv('SHOP_COMMIT', '0123abc');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the note of the worker', () => {
    it('is written every minute', () => {
        expect(config).toEqual({ name: 'worker-state', schedule: '* * * * *' });
    });

    it('holds commit and mode and ends after 3 minutes', async () => {
        await writeWorkerState();
        const [key, text, ...end] = set.mock.calls[0] ?? [];
        expect(key).toBe(WORKER_STATE);
        expect(JSON.parse(String(text))).toEqual({
            commit: '0123abc',
            mode: 'live',
        });
        expect(end).toEqual(['EX', 180]);
    });

    it('says that the commit is not known', async () => {
        vi.stubEnv('SHOP_COMMIT', '');
        await writeWorkerState();
        expect(JSON.parse(String(set.mock.calls[0]?.[1]))).toEqual({
            commit: null,
            mode: 'live',
        });
    });

    it('stands there also when the settings cannot be read', async () => {
        writeErrorSettings.mockRejectedValue(new Error('no database'));
        await expect(writeWorkerState()).rejects.toThrow('no database');
        expect(set).toHaveBeenCalledOnce();
    });

    it('fails loud without Redis', async () => {
        set.mockRejectedValue(new Error('no Redis'));
        await expect(writeWorkerState()).rejects.toThrow('no Redis');
    });
});
