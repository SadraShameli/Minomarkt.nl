import type { MedusaContainer } from '@medusajs/framework/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import jobs from '../../../src/scripts/shop/jobs.ts';

const { loadJobs, readJobs, runJobOnce, settings } = vi.hoisted(() => ({
    loadJobs: vi.fn(),
    readJobs: vi.fn(),
    runJobOnce: vi.fn(),
    settings: { jobsStopped: false },
}));

vi.mock('../../../src/lib/jobs/run-job.ts', () => ({
    JobOutcome: {
        AlreadyRan: 'already_ran',
        Done: 'done',
        Failed: 'failed',
        Unknown: 'unknown',
    },
    loadJobs,
    runJobOnce,
}));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async () => settings,
}));
vi.mock('../../../src/workflows/messages/message-overview.ts', () => ({
    readJobs,
}));

const context = { page: 1, person: null, scope: {} as MedusaContainer };
const NAME = { name: 'sync-payments' };
const { list, run } = jobs.works;

beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ now: new Date('2027-01-09T14:02:00.000Z') });
    settings.jobsStopped = false;
    loadJobs.mockResolvedValue([
        { config: NAME, times: '*/5 * * * *' },
        { config: { name: 'clean-up' }, times: '04:00' },
    ]);
    readJobs.mockResolvedValue([
        {
            lastGoodRun: { started_at: new Date('2027-01-09T13:55:00.000Z') },
            lastRun: {
                error: 'Error 500',
                started_at: new Date('2027-01-09T14:00:00.000Z'),
            },
            name: 'sync-payments',
            times: '*/5 * * * *',
        },
        { lastGoodRun: null, lastRun: null, name: 'clean-up', times: '04:00' },
    ]);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('jobs list', () => {
    it('shows times, the last and the next turn in Dutch time', async () => {
        expect(await list?.run(context, {})).toEqual({
            rows: [
                {
                    fout: 'Error 500',
                    'laatste keer': '2027-01-09 15:00',
                    'laatste keer goed': '2027-01-09 14:55',
                    taak: 'sync-payments',
                    tijden: '*/5 * * * *',
                    'volgende keer': '2027-01-09 15:05',
                },
                {
                    fout: null,
                    'laatste keer': null,
                    'laatste keer goed': null,
                    taak: 'clean-up',
                    tijden: '04:00',
                    'volgende keer': '2027-01-10 04:00',
                },
            ],
        });
    });

    it('says that all jobs are stopped', async () => {
        settings.jobsStopped = true;
        expect(await list?.run(context, {})).toMatchObject({
            rows: [
                { 'volgende keer': 'gestopt' },
                { 'volgende keer': 'gestopt' },
            ],
        });
    });
});

describe('jobs run', () => {
    it('runs one job once, also while all jobs are stopped', async () => {
        settings.jobsStopped = true;
        runJobOnce.mockResolvedValue({ outcome: 'done', result: { seen: 2 } });
        expect(run).toMatchObject({ changes: true, needsConfirm: true });
        expect(await run?.run(context, NAME)).toEqual({
            lines: ['sync-payments is klaar.', '{"seen":2}'],
        });
        expect(runJobOnce).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            'sync-payments',
        );
    });

    it.each([
        [{ outcome: 'already_ran' }, 'Er is niets gestart'],
        [{ error: 'Error 500', outcome: 'failed' }, 'mislukt: Error 500'],
    ])('fails on %o', async (answer, text) => {
        runJobOnce.mockResolvedValue(answer);
        await expect(run?.run(context, NAME)).rejects.toThrow(text);
    });

    it('names the jobs that exist', async () => {
        await expect(
            run?.run(context, { name: 'invented' }),
        ).rejects.toThrow('sync-payments, clean-up');
        expect(runJobOnce).not.toHaveBeenCalled();
    });

    it('starts nothing with test', async () => {
        if (!run?.changes) {
            throw new Error('This command changes something.');
        }
        expect(await run.test(context, NAME)).toEqual({
            lines: [expect.stringContaining('zou nu één keer starten')],
        });
        expect(runJobOnce).not.toHaveBeenCalled();
    });
});
