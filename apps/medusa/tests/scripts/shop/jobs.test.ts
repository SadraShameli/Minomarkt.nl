import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import jobs from '~/scripts/shop/jobs';

const { loadJobs, readJobs, runJobOnce, settings, writeLog } = vi.hoisted(
    () => ({
        loadJobs: vi.fn(),
        readJobs: vi.fn(),
        runJobOnce: vi.fn(),
        settings: { jobsStopped: false },
        writeLog: vi.fn(),
    }),
);

vi.mock('~/lib/jobs/run-job', () => ({
    JobOutcome: {
        AlreadyRan: 'already_ran',
        Done: 'done',
        Failed: 'failed',
        Unknown: 'unknown',
    },
    loadJobs,
    runJobOnce,
}));
vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeLog,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => settings,
}));
vi.mock('~/workflows/messages/message-overview', () => ({
    readJobs,
}));

const context = {
    page: 1,
    person: {
        email: 'owner@example.test',
        id: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: 'user_owner',
    },
    scope: {} as MedusaContainer,
};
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
        expect(run).toMatchObject({
            action: StaffAction.JobRun,
            changes: true,
        });
        expect(await run?.run(context, NAME)).toEqual({
            lines: ['sync-payments is klaar.', '{"seen":2}'],
        });
        expect(runJobOnce).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            'sync-payments',
        );
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            expect.objectContaining({
                action: 'job.run',
                person: matching(
                    expect.objectContaining({ staffId: 'staff_owner' }),
                ),
                result: 'done',
                subject: 'sync-payments',
            }),
        );
    });

    it.each([
        [{ outcome: 'already_ran' }, 'Er is niets gestart', 'refused'],
        [
            { error: 'Error 500', outcome: 'failed' },
            'mislukt: Error 500',
            'failed',
        ],
    ])('fails on %o', async (answer, text, result) => {
        runJobOnce.mockResolvedValue(answer);
        await expect(run?.run(context, NAME)).rejects.toThrow(text);
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            expect.objectContaining({ result }),
        );
    });

    it('is also in the log when it breaks off', async () => {
        runJobOnce.mockRejectedValue(new Error('No database'));
        await expect(run?.run(context, NAME)).rejects.toThrow('No database');
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            context.scope,
            expect.objectContaining({ result: 'failed' }),
        );
    });

    it('names the jobs that exist', async () => {
        await expect(run?.run(context, { name: 'invented' })).rejects.toThrow(
            'sync-payments, clean-up',
        );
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
