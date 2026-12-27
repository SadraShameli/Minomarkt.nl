import { createHmac } from 'node:crypto';

import {
    LimitCounters,
    secondsToWait,
} from '@minomarkt/observability/limit-counters';
import { captureError } from '@minomarkt/observability/logger';
import { LIMITS, LimitSubject, WithoutCounter } from '@minomarkt/shared/limits';
import type { LimitName } from '@minomarkt/shared/limits';

import { readEnvironment } from '~/environment';

const MINUTE_IN_MS = 60_000;
const WAIT_WITHOUT_COUNTER_IN_SECONDS = 60;

export interface LimitAnswer {
    readonly allowed: boolean;
    readonly isUncounted?: true;
    readonly waitSeconds: number;
}

const ALLOWED: LimitAnswer = { allowed: true, waitSeconds: 0 };

const reportedInMinute = new Map<LimitName, number>();

const counters = new LimitCounters(() => ({
    address: readEnvironment().REDIS_URL,
    prefix: 'limit',
}));

export function keyOf(name: LimitName, subject: string | undefined): string {
    const isShared = LIMITS[name].subject === LimitSubject.Everybody;
    if (subject === undefined && !isShared) {
        throw new Error(`The limit ${name} needs to know who is counted`);
    }
    return createHmac('sha256', readEnvironment().PERSON_KEY)
        .update(`limit:${name}:${isShared ? '' : subject}`)
        .digest('hex');
}

function reportOncePerMinute(name: LimitName, fault: unknown): void {
    const minute = Math.floor(Date.now() / MINUTE_IN_MS);
    if (reportedInMinute.get(name) === minute) {
        return;
    }
    reportedInMinute.set(name, minute);
    captureError(
        new Error(`The limit ${name} could not be counted`, {
            cause: counters.fault ?? fault,
        }),
        { fields: { limit: name }, tag: 'limits' },
    );
}

function refusedFor(milliseconds: number): LimitAnswer {
    return {
        allowed: false,
        waitSeconds: secondsToWait(milliseconds),
    };
}

export function answerWithoutCounter(
    name: LimitName,
    fault: unknown,
): LimitAnswer {
    reportOncePerMinute(name, fault);
    return LIMITS[name].withoutCounter === WithoutCounter.LetThrough
        ? ALLOWED
        : {
              allowed: false,
              isUncounted: true,
              waitSeconds: WAIT_WITHOUT_COUNTER_IN_SECONDS,
          };
}

export async function countAttempt(
    name: LimitName,
    subject?: string,
): Promise<LimitAnswer> {
    const key = keyOf(name, subject);
    try {
        const counter = await counters.counterOf(name);
        const { consumedPoints, msBeforeNext } = await counter.penalty(key);
        return consumedPoints > LIMITS[name].number
            ? refusedFor(msBeforeNext)
            : ALLOWED;
    } catch (error) {
        return answerWithoutCounter(name, error);
    }
}

export async function isReached(
    name: LimitName,
    subject?: string,
): Promise<LimitAnswer> {
    const key = keyOf(name, subject);
    try {
        const counter = await counters.counterOf(name);
        const count = await counter.get(key);
        return count !== null && count.consumedPoints >= LIMITS[name].number
            ? refusedFor(count.msBeforeNext)
            : ALLOWED;
    } catch (error) {
        return answerWithoutCounter(name, error);
    }
}

export async function giveBackAttempt(
    name: LimitName,
    subject: string,
): Promise<void> {
    const key = keyOf(name, subject);
    try {
        await counters.giveBack(name, key);
    } catch (error) {
        reportOncePerMinute(name, error);
    }
}
