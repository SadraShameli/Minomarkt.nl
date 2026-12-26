import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reportGoodTurn } from '../../../src/lib/jobs/heartbeat.ts';

const MONITOR = 'https://monitor.example.test/api/push/invented-token';

const { environment } = vi.hoisted(() => ({
    environment: { JOB_MONITORS: {} as Record<string, string> },
}));

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => environment,
}));

const logger = { error: vi.fn() };
const scope = { resolve: () => logger } as unknown as MedusaContainer;
const ask = vi.fn<(address: URL) => Promise<Response>>();

beforeEach(() => {
    vi.resetAllMocks();
    environment.JOB_MONITORS = { invented: MONITOR };
    ask.mockResolvedValue(new Response('{"ok":true}'));
    vi.stubGlobal('fetch', ask);
    vi.stubEnv('SHOP_MODE', 'live');
});

afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
});

describe('the report to the monitor', () => {
    it('goes to the address of the job', async () => {
        await reportGoodTurn(scope, 'invented');
        expect(String(ask.mock.calls[0]?.[0])).toBe(`${MONITOR}?status=up`);
    });

    it('stays away for a job without a monitor', async () => {
        await reportGoodTurn(scope, 'other');
        expect(ask).not.toHaveBeenCalled();
    });

    it('never leaves the computer of a developer', async () => {
        vi.stubEnv('SHOP_MODE', 'local');
        await reportGoodTurn(scope, 'invented');
        expect(ask).not.toHaveBeenCalled();
    });

    it.each([
        ['refuses', async () => new Response('', { status: 404 })],
        [
            'does not answer',
            async () => {
                throw new Error(MONITOR);
            },
        ],
    ])('fails no job and logs no address when it %s', async (_name, answer) => {
        ask.mockImplementation(answer);
        await reportGoodTurn(scope, 'invented');
        expect(logger.error).toHaveBeenCalledOnce();
        expect(JSON.stringify(logger.error.mock.calls)).not.toContain('token');
    });
});
