import { SignupState } from '@minomarkt/shared/values/requests';
import { addMinutes, addSeconds, max } from 'date-fns';

import { type BrevoAnswer, BrevoResult } from '../../lib/brevo/answers.ts';

const MOST_ATTEMPTS = 6;
const PROCESSING_SECONDS = 120;
const POSTPONED_MINUTES = 10;

export const WAITING_STATES = [
    SignupState.Pending,
    SignupState.Processing,
] as const;

export const OPEN_STATES = [
    ...WAITING_STATES,
    SignupState.Confirming,
] as const;

export interface SignupProgress {
    readonly attempts: number;
    readonly last_answer: string | null;
    readonly list: string | null;
    readonly next_attempt_at: Date | null;
    readonly state: SignupState;
}

export function started(now: Date): SignupProgress {
    return {
        attempts: 0,
        last_answer: null,
        list: null,
        next_attempt_at: now,
        state: SignupState.Pending,
    };
}

export function isDue(
    { next_attempt_at: next, state }: SignupProgress,
    now: Date,
): boolean {
    return (
        WAITING_STATES.some((waiting) => waiting === state) &&
        next !== null &&
        next <= now
    );
}

export function mayBeTried(
    { attempts, list }: SignupProgress,
    presentList: string,
): boolean {
    return (
        attempts < MOST_ATTEMPTS && (list === null || list === presentList)
    );
}

export function postponed(
    progress: SignupProgress,
    now: Date,
): SignupProgress {
    return {
        ...progress,
        next_attempt_at: addMinutes(now, POSTPONED_MINUTES),
        state: SignupState.Pending,
    };
}

export function claimed(
    { attempts }: SignupProgress,
    list: string,
    now: Date,
): SignupProgress {
    return {
        attempts: attempts + 1,
        last_answer: null,
        list,
        next_attempt_at: addSeconds(now, PROCESSING_SECONDS),
        state: SignupState.Processing,
    };
}

export function unclaimed(
    claim: SignupProgress,
    now: Date,
): SignupProgress {
    return postponed({ ...claim, attempts: claim.attempts - 1 }, now);
}

function ended(
    progress: SignupProgress,
    state: SignupState,
    answer: string | null = progress.last_answer,
): SignupProgress {
    return { ...progress, last_answer: answer, next_attempt_at: null, state };
}

export function failed(progress: SignupProgress): SignupProgress {
    return ended(progress, SignupState.Failed);
}

export function cancelled(progress: SignupProgress): SignupProgress {
    return ended(progress, SignupState.Cancelled);
}

export function answered(
    claim: SignupProgress,
    { result, status, waitSeconds }: BrevoAnswer,
    now: Date,
): SignupProgress {
    const answer = status === null ? 'no answer' : String(status);
    switch (result) {
        case BrevoResult.Accepted:
            return ended(claim, SignupState.Accepted, answer);
        case BrevoResult.Invited:
            return ended(claim, SignupState.Confirming, answer);
        case BrevoResult.Refused:
            return ended(claim, SignupState.Failed, answer);
        case BrevoResult.TryAgain:
            return claim.attempts >= MOST_ATTEMPTS
                ? ended(claim, SignupState.Failed, answer)
                : {
                      ...claim,
                      last_answer: answer,
                      next_attempt_at: max([
                          addMinutes(now, 2 ** (claim.attempts - 1)),
                          addSeconds(now, waitSeconds ?? 0),
                      ]),
                      state: SignupState.Pending,
                  };
    }
}
