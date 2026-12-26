import { SignupState } from '@minomarkt/shared/values/requests';
import { describe, expect, it } from 'vitest';

import { BrevoResult } from '../../../src/lib/brevo/answers.ts';
import {
    answered,
    cancelled,
    claimed,
    isDue,
    mayBeTried,
    postponed,
    started,
    unclaimed,
} from '../../../src/workflows/newsletter/states.ts';

const NOW = new Date('2027-01-09T12:00:00.000Z');

function later(seconds: number): Date {
    return new Date(NOW.getTime() + seconds * 1000);
}

function claimAfter(attempts: number) {
    return claimed({ ...started(NOW), attempts: attempts - 1 }, '7', NOW);
}

function answer(result: BrevoResult, waitSeconds: number | null = null) {
    return { result, status: 500, waitSeconds };
}

describe('the states of a signup', () => {
    it('starts due, is taken for 120 seconds, and is due again after a crash', () => {
        expect(isDue(started(NOW), NOW)).toBe(true);
        const claim = claimAfter(1);
        expect(claim).toMatchObject({
            attempts: 1,
            list: '7',
            state: SignupState.Processing,
        });
        expect(isDue(claim, later(119))).toBe(false);
        expect(isDue(claim, later(120))).toBe(true);
    });

    it.each([
        [BrevoResult.Accepted, SignupState.Accepted],
        [BrevoResult.Invited, SignupState.Confirming],
        [BrevoResult.Refused, SignupState.Failed],
    ])('ends after %s as %s', (result, state) => {
        const progress = answered(claimAfter(1), answer(result), NOW);
        expect(progress).toMatchObject({ next_attempt_at: null, state });
        expect(isDue(progress, later(9999))).toBe(false);
    });

    it.each([
        [1, 1],
        [2, 2],
        [3, 4],
        [4, 8],
        [5, 16],
    ])('waits after attempt %i for %i minutes', (attempt, minutes) => {
        expect(
            answered(claimAfter(attempt), answer(BrevoResult.TryAgain), NOW),
        ).toMatchObject({
            next_attempt_at: later(minutes * 60),
            state: SignupState.Pending,
        });
    });

    it('waits longer when Brevo asks for it, never shorter', () => {
        const wait = (seconds: number) =>
            answered(
                claimAfter(2),
                answer(BrevoResult.TryAgain, seconds),
                NOW,
            ).next_attempt_at;
        expect(wait(900)).toEqual(later(900));
        expect(wait(5)).toEqual(later(120));
    });

    it('fails at the sixth attempt', () => {
        expect(
            answered(claimAfter(6), answer(BrevoResult.TryAgain), NOW).state,
        ).toBe(SignupState.Failed);
    });

    it('waits 10 minutes without using an attempt', () => {
        const waiting = { attempts: 0, next_attempt_at: later(600) };
        expect(postponed(started(NOW), NOW)).toMatchObject(waiting);
        expect(unclaimed(claimAfter(1), NOW)).toMatchObject(waiting);
    });

    it('is not tried for another list or a seventh time', () => {
        expect(mayBeTried(started(NOW), '8')).toBe(true);
        expect(mayBeTried(claimAfter(1), '7')).toBe(true);
        expect(mayBeTried(claimAfter(1), '8')).toBe(false);
        expect(mayBeTried(claimAfter(6), '7')).toBe(false);
    });

    it('never goes on after a cancel', () => {
        expect(isDue(cancelled(started(NOW)), later(9999))).toBe(false);
    });
});
