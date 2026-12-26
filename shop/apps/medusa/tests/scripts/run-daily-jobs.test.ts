import type { ExecArgs } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { JobAnswer } from '../../src/lib/jobs/run-job.ts';
import runDailyJobs from '../../src/scripts/run-daily-jobs.ts';

const { runJobOnce } = vi.hoisted(() => ({
    runJobOnce:
        vi.fn<(scope: unknown, name: string) => Promise<JobAnswer>>(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    JobOutcome: {
        AlreadyRan: 'already_ran',
        Done: 'done',
        Failed: 'failed',
        Unknown: 'unknown',
    },
    runJobOnce,
}));

const logger = { info: vi.fn(), warn: vi.fn() };
const input = {
    args: [],
    container: { resolve: () => logger },
} as unknown as ExecArgs;

function answers(special: Readonly<Record<string, JobAnswer>>): void {
    runJobOnce.mockImplementation(
        async (_scope, name) =>
            special[name] ?? { outcome: 'done', result: null },
    );
}

function started(): string[] {
    return runJobOnce.mock.calls.map(([, name]) => name);
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('the command for the daily jobs', () => {
    it('runs them in the order of the switch', async () => {
        answers({});
        await runDailyJobs(input);
        expect(started()).toEqual([
            'expire-points',
            'best-sellers',
            'clean-up',
            'refresh-search',
            'morning-report',
            'google-figures',
        ]);
    });

    it('goes on after most failures and names them', async () => {
        answers({
            'best-sellers': { error: 'Error', outcome: 'failed' },
            'morning-report': { outcome: 'unknown' },
            'refresh-search': { outcome: 'already_ran' },
        });
        await expect(runDailyJobs(input)).rejects.toThrow(
            'best-sellers, morning-report',
        );
        expect(started()).toHaveLength(6);
    });

    it.each(['expire-points', 'clean-up'])('stops after %s', async (name) => {
        answers({ [name]: { error: 'Error', outcome: 'failed' } });
        await expect(runDailyJobs(input)).rejects.toThrow('google-figures');
        expect(started().at(-1)).toBe(name);
    });
});
