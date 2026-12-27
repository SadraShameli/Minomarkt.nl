import { add, addSeconds, type Duration, max } from 'date-fns';

const WAITS: readonly Duration[] = [
    { minutes: 1 },
    { minutes: 5 },
    { minutes: 30 },
    { minutes: 120 },
    { hours: 12 },
];

const SMS_KEY_LASTS: Duration = { hours: 3 };

export const LAST_ATTEMPT = WAITS.length + 1;

export function nextAttemptAt(
    attempt: number,
    now: Date,
    waitSeconds: number | null = null,
): Date | null {
    const wait = WAITS[attempt - 1];
    return wait === undefined
        ? null
        : max([add(now, wait), addSeconds(now, waitSeconds ?? 0)]);
}

export function mayComeTwice(firstTriedAt: Date, attemptAt: Date): boolean {
    return attemptAt > add(firstTriedAt, SMS_KEY_LASTS);
}
