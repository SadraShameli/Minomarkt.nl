import { describe, expect, it, vi } from 'vitest';

import {
    judgeChanges,
    judgeCopy,
    judgePhotos,
    judgeRestoreTest,
} from '../../../src/workflows/running/read-backup-state.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/modules/system/index.ts', () => ({
    SYSTEM_MODULE: 'system',
}));

const NOW = new Date('2027-01-09T05:00:00.000Z');

function before({ hours = 0, minutes = 0 }): Date {
    return new Date(NOW.getTime() - (hours * 60 + minutes) * 60_000);
}

function databaseCopy(end: Date, error: boolean | null = false) {
    return { error, timestamp: { start: 1, stop: end.getTime() / 1000 } };
}

describe('the changes', () => {
    it('are good when nothing waits, also after a quiet hour', () => {
        const last = before({ hours: 1 });
        expect(
            judgeChanges({ last_sent_at: last, waiting_since: null }, NOW),
        ).toEqual({ good: true, lastGoodAt: last.toISOString() });
    });

    it('are not good when one was not sent for 5 minutes', () => {
        const last = before({ minutes: 5 });
        const state = (minutes: number) =>
            judgeChanges(
                { last_sent_at: last, waiting_since: before({ minutes }) },
                NOW,
            ).good;
        expect(state(3)).toBe(true);
        expect(state(4)).toBe(false);
    });

    it('say that nothing was ever sent', () => {
        expect(
            judgeChanges(
                { last_sent_at: null, waiting_since: before({ hours: 1 }) },
                NOW,
            ),
        ).toEqual({ good: false, lastGoodAt: null });
    });
});

describe('the copy of the database', () => {
    it('is not good when it is older than 26 hours', () => {
        const state = (minutes: number) =>
            judgeCopy(
                [{ backup: [databaseCopy(before({ hours: 26, minutes }))] }],
                NOW,
            ).good;
        expect(state(0)).toBe(true);
        expect(state(1)).toBe(false);
    });

    it('counts the newest one without a fault', () => {
        const good = before({ hours: 20 });
        const backup = [
            databaseCopy(before({ hours: 44 })),
            databaseCopy(good, null),
            databaseCopy(before({ hours: 2 }), true),
        ];
        expect(judgeCopy([{ backup }], NOW)).toEqual({
            good: true,
            lastGoodAt: good.toISOString(),
        });
    });

    it('is not good when there is none', () => {
        const none = { good: false, lastGoodAt: null };
        expect(judgeCopy([], NOW)).toEqual(none);
        expect(judgeCopy([{ backup: [] }], NOW)).toEqual(none);
    });
});

describe('the copy of the photos', () => {
    it('is made every hour and may miss two', () => {
        const state = (minutes: number) =>
            judgePhotos(
                [
                    { time: before({ hours: 50 }).toISOString() },
                    { time: before({ hours: 3, minutes }).toISOString() },
                ],
                NOW,
            ).good;
        expect(state(0)).toBe(true);
        expect(state(1)).toBe(false);
    });

    it('reads the times as restic writes them', () => {
        expect(
            judgePhotos([{ time: '2027-01-09T05:30:00.123456789+01:00' }], NOW),
        ).toEqual({ good: true, lastGoodAt: '2027-01-09T04:30:00.123Z' });
    });
});

describe('the restore test', () => {
    it('is not good when it never got its turn', () => {
        expect(judgeRestoreTest([], NOW)).toEqual({
            good: false,
            lastGoodAt: null,
        });
    });

    it('is not good when the last one failed', () => {
        const good = before({ hours: 24 * 9 });
        expect(
            judgeRestoreTest(
                [
                    { good: true, started_at: good },
                    { good: false, started_at: before({ hours: 24 }) },
                ],
                NOW,
            ),
        ).toEqual({ good: false, lastGoodAt: good.toISOString() });
    });

    it('is not good when a quarter went by without one', () => {
        const state = (days: number) =>
            judgeRestoreTest(
                [{ good: true, started_at: before({ hours: days * 24 }) }],
                NOW,
            ).good;
        expect(state(95)).toBe(true);
        expect(state(96)).toBe(false);
    });
});
