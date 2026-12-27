import {
    OWNER_CONFIRMS,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import { momentOf } from '@minomarkt/shared/dates';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

const TODAY = '2027-01-09';
const NAME = { name: 'sync-payments' };
const RUN = ['jobs', 'run', '--name', NAME.name];

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    vi.useFakeTimers({
        now: momentOf(TODAY, '15:02'),
        toFake: ['Date'],
    });
    settings.jobsStopped = false;
    loadJobs.mockResolvedValue([
        { config: NAME, times: '*/5 * * * *' },
        { config: { name: 'clean-up' }, times: '04:00' },
    ]);
    readJobs.mockResolvedValue([
        {
            lastGoodRun: { started_at: momentOf(TODAY, '14:55') },
            lastRun: {
                error: 'Error 500',
                started_at: momentOf(TODAY, '15:00'),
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
        expect(await runForRows('jobs', 'list')).toEqual([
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
        ]);
    });

    it('says that all jobs are stopped', async () => {
        settings.jobsStopped = true;
        expect(await runForRows('jobs', 'list')).toMatchObject([
            { 'volgende keer': 'gestopt' },
            { 'volgende keer': 'gestopt' },
        ]);
    });
});

describe('jobs run', () => {
    it('runs one job once, also while all jobs are stopped', async () => {
        settings.jobsStopped = true;
        runJobOnce.mockResolvedValue({ outcome: 'done', result: { seen: 2 } });
        expect(await runCli(...RUN, ...OWNER_CONFIRMS)).toEqual({
            exitCode: 0,
            output: 'sync-payments is klaar.\n{"seen":2}\n',
        });
        expect(runJobOnce).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            'sync-payments',
        );
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            expect.objectContaining({
                action: 'job.run',
                person: expect.objectContaining({
                    staffId: 'staff_owner',
                }) as unknown,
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
        const { exitCode, output } = await runCli(...RUN, ...OWNER_CONFIRMS);
        expect(exitCode).toBe(1);
        expect(output).toContain(text);
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            expect.objectContaining({ result }),
        );
    });

    it('is also in the log when it breaks off', async () => {
        runJobOnce.mockRejectedValue(new Error('No database'));
        const { exitCode, output } = await runCli(...RUN, ...OWNER_CONFIRMS);
        expect(exitCode).toBe(1);
        expect(output).toContain('No database');
        expect(writeLog).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            expect.objectContaining({ result: 'failed' }),
        );
    });

    it('names the jobs that exist', async () => {
        const { exitCode, output } = await runCli(
            'jobs',
            'run',
            '--name',
            'invented',
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('sync-payments, clean-up');
        expect(runJobOnce).not.toHaveBeenCalled();
    });

    it('starts nothing with --dry-run', async () => {
        expect((await runCli(...RUN, '--dry-run')).output).toContain(
            'zou nu één keer starten',
        );
        expect(runJobOnce).not.toHaveBeenCalled();
    });
});
