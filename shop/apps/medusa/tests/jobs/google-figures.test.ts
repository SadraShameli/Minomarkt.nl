import type { MedusaContainer } from '@medusajs/framework/types';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    reportsOf,
    sendOwnerFigures,
} from '../../src/jobs/google-figures.ts';

const known = vi.hoisted(() => ({
    readOwnerFiguresWithFaults: vi.fn(),
    sendReport: vi.fn(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: ({ name, times }: { name: string; times: string }) => ({
        config: { name, schedule: times },
    }),
}));
vi.mock('../../src/jobs/morning-report.ts', () => ({
    config: { name: 'morning-report' },
}));
vi.mock('../../src/workflows/reports/read/owner-figures.ts', () => ({
    readOwnerFiguresWithFaults: known.readOwnerFiguresWithFaults,
}));
vi.mock('../../src/workflows/reports/send-report.ts', () => ({
    sendReport: known.sendReport,
}));

let finishedAt: Date | null;
const listJobRuns = vi.fn(async () => [{ finished_at: finishedAt }]);
const scope = {
    resolve: () => ({ listJobRuns }),
} as unknown as MedusaContainer;

function sentKinds(): string[] {
    return known.sendReport.mock.calls.map(([, { kind }]) => kind);
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now: new Date('2027-02-04T08:05:00.000Z') });
    finishedAt = new Date('2027-02-04T08:01:00.000Z');
    known.readOwnerFiguresWithFaults.mockResolvedValue({
        failed: ['search'],
        view: {},
    });
    known.sendReport.mockImplementation(
        async (_scope: unknown, { read }: { read: () => Promise<unknown> }) => {
            await read();
            return 1;
        },
    );
});

afterEach(() => {
    vi.useRealTimers();
});

describe('the figures for the owners', () => {
    it.each([
        ['2027-01-09', [ReportKind.GoogleDay]],
        ['2027-01-14', [ReportKind.GoogleDay, ReportKind.GoogleWeek]],
        ['2027-01-04', [ReportKind.GoogleDay, ReportKind.GoogleMonth]],
        [
            '2027-02-04',
            [
                ReportKind.GoogleDay,
                ReportKind.GoogleWeek,
                ReportKind.GoogleMonth,
            ],
        ],
    ])('of %s are %j', (day, kinds) => {
        expect(reportsOf(day).map(({ kind }) => kind)).toEqual(kinds);
    });

    it('follow on the morning report, in order', async () => {
        await expect(sendOwnerFigures(scope)).resolves.toEqual({
            chats: 3,
            failed: ['search'],
        });
        expect(sentKinds()).toEqual([
            ReportKind.GoogleDay,
            ReportKind.GoogleWeek,
            ReportKind.GoogleMonth,
        ]);
        expect(listJobRuns).toHaveBeenCalledWith(
            { job: 'morning-report', turn: '2027-02-04' },
            { take: 1 },
        );
    });

    it('wait as long as the morning report is not finished', async () => {
        finishedAt = null;
        await sendOwnerFigures(scope);
        expect(sentKinds()).toEqual([]);
    });

    it('do not come more than an hour after it', async () => {
        vi.setSystemTime(new Date('2027-02-04T09:01:01.000Z'));
        await sendOwnerFigures(scope);
        expect(sentKinds()).toEqual([]);
    });
});
