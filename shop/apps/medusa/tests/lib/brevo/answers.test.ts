import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    answerOf,
    BrevoResult,
    unreadable,
} from '../../../src/lib/brevo/answers.ts';

beforeEach(() => {
    vi.useFakeTimers({ now: new Date('2027-01-09T12:00:00Z') });
});

afterEach(() => {
    vi.useRealTimers();
});

describe('an answer of Brevo', () => {
    it.each([
        [null, BrevoResult.TryAgain],
        [201, BrevoResult.Accepted],
        [204, BrevoResult.Accepted],
        [400, BrevoResult.Refused],
        [401, BrevoResult.Refused],
        [404, BrevoResult.Refused],
        [408, BrevoResult.TryAgain],
        [429, BrevoResult.TryAgain],
        [500, BrevoResult.TryAgain],
        [503, BrevoResult.TryAgain],
    ])('with status %s is %s', (status, result) => {
        expect(answerOf({ headers: null, status })).toEqual({
            result,
            status,
            waitSeconds: null,
        });
    });

    it.each([
        [{ 'retry-after': '90' }, 90],
        [{ 'retry-after': 'Sat, 09 Jan 2027 12:02:00 GMT' }, 120],
        [{ 'retry-after': 'Sat, 09 Jan 2027 11:00:00 GMT' }, 0],
        [{ 'x-sib-ratelimit-reset': '45' }, 45],
        [{ 'retry-after': '90', 'x-sib-ratelimit-reset': '45' }, 90],
        [{ 'retry-after': 'soon' }, null],
    ])('with status 429 and %j waits %s seconds', (headers, waitSeconds) => {
        expect(
            answerOf({ headers: new Headers(headers), status: 429 }),
        ).toEqual({ result: BrevoResult.TryAgain, status: 429, waitSeconds });
    });

    it('takes the end of the limit only from a reached limit', () => {
        const headers = new Headers({ 'x-sib-ratelimit-reset': '45' });
        expect(answerOf({ headers, status: 500 }).waitSeconds).toBeNull();
    });

    it('is tried again when a good answer cannot be read', () => {
        expect(unreadable({ headers: null, status: 200 }).result).toBe(
            BrevoResult.TryAgain,
        );
        expect(unreadable({ headers: null, status: 400 }).result).toBe(
            BrevoResult.Refused,
        );
    });
});
