import type { MedusaContainer } from '@medusajs/framework/types';
import { captureException } from '@sentry/bun';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reportGoodTurn } from '../../../src/lib/jobs/heartbeat.ts';
import {
    defineJob,
    JobOutcome,
    runJobOnce,
} from '../../../src/lib/jobs/run-job.ts';
import { SYSTEM_MODULE } from '../../../src/modules/system/index.ts';
import type { JobTurn } from '../../../src/modules/system/service.ts';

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

const { alert, loadFolder, settings } = vi.hoisted(() => ({
    alert: vi.fn<(options: { input: unknown }) => Promise<void>>(),
    loadFolder: vi.fn<() => Promise<unknown[]>>(),
    settings: { jobsStopped: false },
}));

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/lib/jobs/heartbeat.ts', () => ({
    reportGoodTurn: vi.fn(),
}));
vi.mock('../../../src/lib/load-folder.ts', () => ({ loadFolder }));
vi.mock('../../../src/modules/system/settings/read.ts', () => ({
    readSettings: async () => settings,
}));
vi.mock('../../../src/workflows/messages/raise-alert.ts', () => ({
    raiseAlertAlone: () => ({ run: alert }),
}));

const NOW = new Date('2027-01-09T08:00:00.000Z');
const logger = { error: vi.fn() };

let runs: Run[];
let scope: MedusaContainer;

function makeSystem() {
    return {
        claimJobRun: async ({ job, repeatsFailed, turn }: JobTurn) => {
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
            const isFailed = !found.complete && found.finished_at !== null;
            return repeatsFailed && isFailed ? found.id : null;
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

function nextMinute(): void {
    vi.setSystemTime(new Date(Date.now() + 60_000));
}

beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.resetAllMocks();
    settings.jobsStopped = false;
    runs = [];
    const system = makeSystem();
    scope = {
        resolve: (name: string) => (name === SYSTEM_MODULE ? system : logger),
    } as unknown as MedusaContainer;
});

afterEach(() => {
    vi.useRealTimers();
});

describe('a job', () => {
    it('runs once when two workers start the same turn', async () => {
        const work = vi.fn(async () => {});
        const job = defineJob({ name: 'invented', times: '09:00', work });
        await Promise.all([job(scope), job(scope)]);
        expect(work).toHaveBeenCalledOnce();
        expect(runs).toHaveLength(1);
    });

    it('writes its result and reports the good turn', async () => {
        const work = async () => ({ sent: 3 });
        await defineJob({ name: 'invented', times: '09:00', work })(scope);
        expect(runs[0]).toMatchObject({
            complete: true,
            finished_at: NOW,
            result: { sent: 3 },
            turn: '2027-01-09',
        });
        expect(reportGoodTurn).toHaveBeenCalledExactlyOnceWith(
            scope,
            'invented',
        );
    });

    it('waits for its time without using its turn', async () => {
        const work = vi.fn(async () => {});
        await defineJob({ name: 'invented', times: '10:00', work })(scope);
        expect(work).not.toHaveBeenCalled();
        expect(runs).toHaveLength(0);
    });

    it('keeps its turn while all jobs are stopped', async () => {
        settings.jobsStopped = true;
        const work = vi.fn(async () => {});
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

    it('writes no personal data and does not report', async () => {
        await failing(scope);
        expect(runs[0]).toMatchObject({
            complete: false,
            error: 'TypeError',
            finished_at: NOW,
        });
        expect(JSON.stringify(logger.error.mock.calls)).not.toContain('anna');
        expect(captureException).toHaveBeenCalledOnce();
        expect(reportGoodTurn).not.toHaveBeenCalled();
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
            work: async () => {},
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
        expect(captureException).toHaveBeenCalledTimes(4);
    });
});

describe('one job by hand', () => {
    it('runs hours late and while all jobs are stopped', async () => {
        settings.jobsStopped = true;
        const work = vi.fn(async () => {});
        loadFolder.mockResolvedValue([
            async () => {},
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
