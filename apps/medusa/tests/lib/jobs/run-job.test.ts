import type { MedusaContainer } from '@medusajs/framework/types';
import { MedusaError, Modules } from '@medusajs/framework/utils';
import { captureError } from '@minomarkt/observability/logger';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { defineJob, JobOutcome, runJobOnce } from '~/lib/jobs/run-job';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { JobTurn } from '~/modules/system/service';

interface Run {
    complete: boolean;
    error: string | null;
    finished_at: Date | null;
    id: string;
    job: string;
    result: unknown;
    started_at: Date;
    turn: string;
}

interface Wanted {
    complete: boolean;
    finished_at?: unknown;
    job: string;
    started_at?: { $gt: Date };
}

const { alert, loadFolder, settings, withoutCaller } = vi.hoisted(() => ({
    alert: vi.fn<(options: { input: unknown }) => Promise<void>>(),
    loadFolder: vi.fn<() => Promise<unknown[]>>(),
    settings: { jobsStopped: false },
    withoutCaller: vi.fn((work: () => unknown) => work()),
}));

vi.mock('@minomarkt/observability/caller', () => ({ withoutCaller }));
vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/lib/load-folder', () => ({ loadFolder }));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => settings,
}));
vi.mock('~/workflows/messages/raise-alert', () => ({
    raiseAlertAlone: () => ({ run: alert }),
}));

const NOW = new Date('2027-01-09T08:00:00.000Z');
const logger = { error: vi.fn() };

let held: Set<string>;
let runs: Run[];
let scope: MedusaContainer;

function makeSystem() {
    return {
        claimJobRun: async ({ isAlone, job, repeatsFailed, turn }: JobTurn) => {
            const found = runs.find(
                (run) => run.job === job && run.turn === turn,
            );
            if (!found) {
                const id = `jobrun_${runs.length + 1}`;
                runs.push({
                    complete: false,
                    error: null,
                    finished_at: null,
                    id,
                    job,
                    result: null,
                    started_at: new Date(),
                    turn,
                });
                return id;
            }
            const isOver = isAlone === true || found.finished_at !== null;
            if (!repeatsFailed || found.complete || !isOver) {
                return null;
            }
            Object.assign(found, { finished_at: null, started_at: new Date() });
            return found.id;
        },
        listJobRuns: async (
            { complete, finished_at, job, started_at }: Wanted,
            { order, take }: { order: { started_at: string }; take: number },
        ) => {
            const found = runs
                .filter(
                    (run) =>
                        run.job === job &&
                        run.complete === complete &&
                        (finished_at === undefined ||
                            run.finished_at !== null) &&
                        (started_at === undefined ||
                            run.started_at > started_at.$gt),
                )
                .toSorted(
                    (one, other) =>
                        one.started_at.getTime() - other.started_at.getTime(),
                );
            return (
                order.started_at === 'DESC' ? found.toReversed() : found
            ).slice(0, take);
        },
        updateJobRuns: async ({ id, ...values }: Partial<Run>) => {
            Object.assign(runs.find((run) => run.id === id) ?? {}, values);
        },
    };
}

const locking = {
    execute: async <Result>(
        key: string,
        work: () => Promise<Result>,
    ): Promise<Result> => {
        if (held.has(key)) {
            throw new MedusaError(
                MedusaError.Types.CONFLICT,
                'Timed-out acquiring lock.',
            );
        }
        held.add(key);
        try {
            return await work();
        } finally {
            held.delete(key);
        }
    },
};

function nextMinute(): void {
    vi.setSystemTime(new Date(Date.now() + 60_000));
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.resetAllMocks();
    settings.jobsStopped = false;
    held = new Set();
    runs = [];
    const services = new Map<string, unknown>([
        [SYSTEM_MODULE, makeSystem()],
        [Modules.LOCKING, locking],
    ]);
    scope = {
        resolve: (name: string) => services.get(name) ?? logger,
    } as unknown as MedusaContainer;
});

afterEach(() => {
    vi.useRealTimers();
});

describe('a job', () => {
    it('runs once when two workers start the same turn', async () => {
        const work = vi.fn();
        const job = defineJob({ name: 'invented', times: '09:00', work });
        await Promise.all([job(scope), job(scope)]);
        expect(work).toHaveBeenCalledOnce();
        expect(runs).toHaveLength(1);
    });

    it('writes its result', async () => {
        const work = async () => ({ sent: 3 });
        await defineJob({ name: 'invented', times: '09:00', work })(scope);
        expect(runs[0]).toMatchObject({
            complete: true,
            finished_at: NOW,
            result: { sent: 3 },
            turn: '2027-01-09',
        });
    });

    it('waits for its time without using its turn', async () => {
        const work = vi.fn();
        await defineJob({ name: 'invented', times: '10:00', work })(scope);
        expect(work).not.toHaveBeenCalled();
        expect(runs).toHaveLength(0);
    });

    it('keeps its turn while all jobs are stopped', async () => {
        settings.jobsStopped = true;
        const work = vi.fn();
        const job = defineJob({ name: 'invented', times: '09:00', work });
        await job(scope);
        expect(runs).toHaveLength(0);
        settings.jobsStopped = false;
        await job(scope);
        expect(work).toHaveBeenCalledOnce();
    });
});

describe('a job that fails', () => {
    const failing = defineJob({
        name: 'invented',
        times: '* * * * *',
        work: async () => {
            throw new TypeError('anna@example.test');
        },
    });

    it('writes no personal data', async () => {
        await failing(scope);
        expect(runs[0]).toMatchObject({
            complete: false,
            error: 'TypeError',
            finished_at: NOW,
        });
        expect(JSON.stringify(logger.error.mock.calls)).not.toContain('anna');
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('alerts from the third failure in a row with one key', async () => {
        for (let turn = 1; turn <= 4; turn += 1) {
            await failing(scope);
            nextMinute();
        }
        expect(alert).toHaveBeenCalledTimes(2);
        for (const [{ input }] of alert.mock.calls) {
            expect(input).toMatchObject({
                kind: 'job_failed',
                subject: { event: 'jobrun_1', id: 'invented', type: 'job' },
            });
        }
    });

    it('counts from zero after a good turn', async () => {
        const good = defineJob({
            name: 'invented',
            times: '* * * * *',
            work: vi.fn(),
        });
        for (const job of [failing, failing, good, failing, failing]) {
            await job(scope);
            nextMinute();
        }
        expect(alert).not.toHaveBeenCalled();
    });

    it('stays failed when the alert cannot be queued', async () => {
        alert.mockRejectedValue(new Error('invented fault'));
        for (let turn = 1; turn <= 3; turn += 1) {
            await failing(scope);
            nextMinute();
        }
        expect(runs).toHaveLength(3);
        expect(captureError).toHaveBeenCalledTimes(4);
    });
});

describe('a job that takes longer than its interval', () => {
    it('is not started a second time meanwhile', async () => {
        const { promise, resolve }: PromiseWithResolvers<void> =
            Promise.withResolvers();
        const work = vi.fn(() => promise);
        const job = defineJob({ name: 'invented', times: '* * * * *', work });
        const first = job(scope);
        nextMinute();
        await job(scope);
        expect(work).toHaveBeenCalledOnce();
        resolve();
        await first;
        nextMinute();
        await job(scope);
        expect(work).toHaveBeenCalledTimes(2);
    });

    it('fails loud when the lock itself is broken', async () => {
        vi.spyOn(locking, 'execute').mockRejectedValueOnce(
            new Error('Connection is closed.'),
        );
        const work = vi.fn();
        const job = defineJob({ name: 'invented', times: '* * * * *', work });
        await expect(job(scope)).rejects.toThrow('Connection is closed.');
        expect(work).not.toHaveBeenCalled();
        expect(captureError).toHaveBeenCalledExactlyOnceWith(
            expect.any(Error),
            { tag: 'job invented' },
        );
    });

    it('never carries who asked for it', async () => {
        const job = defineJob({
            name: 'invented',
            times: '* * * * *',
            work: vi.fn(),
        });
        await job(scope);
        nextMinute();
        await job.runByHand(scope);
        expect(withoutCaller).toHaveBeenCalledTimes(2);
    });
});

describe('a daily job that fails', () => {
    const quarter = (number: number): void => {
        vi.setSystemTime(new Date(NOW.getTime() + number * 15 * 60_000 + 900));
    };

    it('is tried again until it is good, without an alert', async () => {
        const work = vi
            .fn<() => Promise<void>>()
            .mockRejectedValueOnce(new Error('invented fault'))
            .mockResolvedValue();
        const job = defineJob({ name: 'invented', times: '09:00', work });
        for (const number of [0, 1, 2]) {
            quarter(number);
            await job(scope);
        }
        expect(work).toHaveBeenCalledTimes(2);
        expect(runs).toHaveLength(1);
        expect(runs[0]).toMatchObject({ complete: true });
        expect(alert).not.toHaveBeenCalled();
    });

    it('alerts once, after its last try of the day', async () => {
        const work = vi.fn(async () => {
            throw new Error('invented fault');
        });
        const job = defineJob({ name: 'invented', times: '09:00', work });
        for (const number of [0, 1, 2, 3]) {
            quarter(number);
            await job(scope);
        }
        expect(alert).not.toHaveBeenCalled();
        for (const number of [4, 5]) {
            quarter(number);
            await job(scope);
        }
        expect(work).toHaveBeenCalledTimes(5);
        expect(alert).toHaveBeenCalledOnce();
        expect(alert.mock.calls[0]?.[0].input).toMatchObject({
            kind: 'job_failed',
            subject: { event: 'jobrun_1', id: 'invented', type: 'job' },
        });
    });

    it('goes on when the program stopped halfway', async () => {
        runs.push({
            complete: false,
            error: null,
            finished_at: null,
            id: 'jobrun_1',
            job: 'invented',
            result: null,
            started_at: NOW,
            turn: '2027-01-09',
        });
        const work = vi.fn();
        quarter(1);
        await defineJob({ name: 'invented', times: '09:00', work })(scope);
        expect(work).toHaveBeenCalledOnce();
        expect(runs[0]).toMatchObject({ complete: true });
    });
});

describe('one job by hand', () => {
    it('runs hours late and while all jobs are stopped', async () => {
        settings.jobsStopped = true;
        const work = vi.fn();
        loadFolder.mockResolvedValue([
            vi.fn(),
            defineJob({ name: 'invented', times: '03:00', work }),
        ]);
        expect(await runJobOnce(scope, 'invented')).toEqual({
            outcome: JobOutcome.Done,
            result: null,
        });
        expect(await runJobOnce(scope, 'invented')).toEqual({
            outcome: JobOutcome.AlreadyRan,
        });
        expect(work).toHaveBeenCalledOnce();
    });

    it('runs again after it failed', async () => {
        const work = vi
            .fn<() => Promise<void>>()
            .mockRejectedValueOnce(new RangeError('invented fault'))
            .mockResolvedValue();
        loadFolder.mockResolvedValue([
            defineJob({ name: 'invented', times: '03:00', work }),
        ]);
        expect(await runJobOnce(scope, 'invented')).toEqual({
            error: 'RangeError',
            outcome: JobOutcome.Failed,
        });
        expect(await runJobOnce(scope, 'invented')).toMatchObject({
            outcome: JobOutcome.Done,
        });
    });

    it('says that a job is not there', async () => {
        loadFolder.mockResolvedValue([]);
        expect(await runJobOnce(scope, 'invented')).toEqual({
            outcome: JobOutcome.Unknown,
        });
    });
});
