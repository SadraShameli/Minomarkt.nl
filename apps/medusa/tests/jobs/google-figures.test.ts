import type { MedusaContainer } from '@medusajs/framework/types';
import { ReportKind } from '@minomarkt/shared/values/message-kinds';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reportsOf, sendOwnerFigures } from '~/jobs/google-figures';

const known = vi.hoisted(() => ({
    readOwnerFiguresWithFaults: vi.fn(),
    sendReport:
        vi.fn<
            (
                scope: unknown,
                report: { kind: string; read: () => Promise<unknown> },
            ) => unknown
        >(),
}));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: ({ name, times }: { name: string; times: string }) => ({
        config: { name, schedule: times },
    }),
}));
vi.mock('~/jobs/morning-report', () => ({
    default: { config: { name: 'morning-report' }, times: '09:00' },
}));
vi.mock('~/workflows/reports/read/owner-figures', () => ({
    readOwnerFiguresWithFaults: known.readOwnerFiguresWithFaults,
}));
vi.mock('~/workflows/reports/send-report', () => ({
    sendReport: known.sendReport,
}));

let complete: boolean;
let finishedAt: Date | null;
const listJobRuns = vi.fn(async () => [{ complete, finished_at: finishedAt }]);
const scope = {
    resolve: () => ({ listJobRuns }),
} as unknown as MedusaContainer;

function sentKinds(): string[] {
    return known.sendReport.mock.calls.map(([, { kind }]) => kind);
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ now: new Date('2027-02-04T08:05:00.000Z') });
    complete = true;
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

    it.each([
        ['wait', 'is tried again', '2027-02-04T08:45:05.000Z', 0],
        ['come', 'failed for the last time', '2027-02-04T09:00:05.000Z', 3],
    ])('%s when the morning report %s', async (_does, _when, at, sent) => {
        complete = false;
        finishedAt = new Date(at);
        vi.setSystemTime(finishedAt);
        await sendOwnerFigures(scope);
        expect(sentKinds()).toHaveLength(sent);
    });

    it('of a week still come when those of the day fail', async () => {
        known.sendReport.mockRejectedValueOnce(new Error('invented fault'));
        await expect(sendOwnerFigures(scope)).rejects.toThrow(AggregateError);
        expect(sentKinds()).toEqual([
            ReportKind.GoogleDay,
            ReportKind.GoogleWeek,
            ReportKind.GoogleMonth,
        ]);
    });

    it('do not come more than an hour after it', async () => {
        vi.setSystemTime(new Date('2027-02-04T09:01:01.000Z'));
        await sendOwnerFigures(scope);
        expect(sentKinds()).toEqual([]);
    });
});
