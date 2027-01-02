import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, expect, it, vi } from 'vitest';

import job from '~/jobs/telegram-waiting';

const { listJobRuns, reconnect } = vi.hoisted(() => ({
    listJobRuns: vi.fn(),
    reconnect: vi.fn(),
}));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: ({ work }: { work: object }) =>
        Object.assign(work, { config: {} }),
}));
vi.mock('~/telegram/setup', () => ({ reconnectWaitingBots: reconnect }));

const scope = {
    resolve: () => ({ listJobRuns }),
} as unknown as MedusaContainer;

beforeEach(() => {
    reconnect.mockReset();
});

const SILENT = { kitchen: '2027-01-10T11:00:00.000Z' };

it.each([
    ['nothing before the first run', [], {}],
    ['nothing from an older result', [{ result: { reconnected: 0 } }], {}],
    [
        'the silence of the last run',
        [{ result: { silentSince: SILENT } }],
        SILENT,
    ],
])('hands on %s', async (_, runs, silentSince) => {
    listJobRuns.mockResolvedValue(runs);
    await job(scope);
    expect(reconnect).toHaveBeenCalledExactlyOnceWith(silentSince);
});
