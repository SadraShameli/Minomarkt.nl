import { describe, expect, it, vi } from 'vitest';

import { judgeJob } from '../../../../src/modules/system/status/jobs.ts';

vi.mock('../../../../src/workflows/messages/message-overview.ts', () => ({
    readJobs: vi.fn(),
}));

const NOW = new Date('2030-01-09T12:00:00.000Z');

function runAt(moment: string, complete = true) {
    return {
        complete,
        error: complete ? null : 'Invented fault',
        finished_at: new Date(moment),
        result: null,
        started_at: new Date(moment),
        turn: moment,
    };
}

function judge(times: string, lastRun: string | null, isStopped = false) {
    const run = lastRun === null ? null : runAt(lastRun);
    return judgeJob(
        { lastGoodRun: run, lastRun: run, name: 'invented', times },
        { isStopped, now: NOW },
    ).health;
}

describe('the health of a job', () => {
    it.each([
        ['*/5 * * * *', '2030-01-09T11:51:00.000Z', 'good'],
        ['*/5 * * * *', '2030-01-09T11:49:00.000Z', 'late'],
        ['0 * * * *', '2030-01-09T10:01:00.000Z', 'good'],
        ['0 * * * *', '2030-01-09T09:00:00.000Z', 'late'],
        ['05:00', '2030-01-09T04:05:00.000Z', 'good'],
        ['05:00', '2030-01-08T04:05:00.000Z', 'late'],
        ['12:30', '2030-01-08T11:30:00.000Z', 'good'],
        ['* * * * *', null, 'never'],
    ])('%s with a last run at %s is %s', (times, lastRun, health) => {
        expect(judge(times, lastRun)).toBe(health);
    });

    it('is stopped while all jobs are stopped', () => {
        expect(judge('* * * * *', null, true)).toBe('stopped');
    });

    it('is failed after a fault, also when it was good before', () => {
        const job = judgeJob(
            {
                lastGoodRun: runAt('2030-01-09T11:58:00.000Z'),
                lastRun: runAt('2030-01-09T11:59:00.000Z', false),
                name: 'invented',
                times: '* * * * *',
            },
            { isStopped: false, now: NOW },
        );
        expect(job).toMatchObject({
            error: 'Invented fault',
            health: 'failed',
            seconds: 0,
        });
    });
});
