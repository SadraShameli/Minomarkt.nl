import { describe, expect, it } from 'vitest';

import {
    LAST_ATTEMPT,
    mayComeTwice,
    nextAttemptAt,
} from '../../../src/workflows/messages/backoff.ts';

const NOW = new Date('2027-01-09T12:00:00.000Z');

function minutesLater(minutes: number): Date {
    return new Date(NOW.getTime() + minutes * 60_000);
}

describe('the next attempt', () => {
    it.each([
        [1, 1],
        [2, 5],
        [3, 30],
        [4, 120],
        [5, 720],
    ])('after attempt %i comes %i minutes later', (attempt, minutes) => {
        expect(nextAttemptAt(attempt, NOW)).toEqual(minutesLater(minutes));
    });

    it('does not come after the last one', () => {
        expect(LAST_ATTEMPT).toBe(6);
        expect(nextAttemptAt(LAST_ATTEMPT, NOW)).toBeNull();
    });

    it('is never earlier than the service asks', () => {
        expect(nextAttemptAt(1, NOW, 600)).toEqual(minutesLater(10));
        expect(nextAttemptAt(1, NOW, 5)).toEqual(minutesLater(1));
    });

    it('stays within the 24 hours of a key for mail', () => {
        let moment = NOW;
        for (let attempt = 1; attempt < LAST_ATTEMPT; attempt += 1) {
            moment = nextAttemptAt(attempt, moment) ?? moment;
        }
        expect(moment.getTime() - NOW.getTime()).toBeLessThan(
            24 * 60 * 60_000,
        );
    });
});

describe('an SMS that may have been sent', () => {
    it('can come twice after the 3 hours of its key', () => {
        expect(mayComeTwice(NOW, minutesLater(180))).toBe(false);
        expect(mayComeTwice(NOW, minutesLater(181))).toBe(true);
    });
});
