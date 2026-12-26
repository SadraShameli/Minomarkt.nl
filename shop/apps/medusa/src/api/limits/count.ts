import { createHmac } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';

import { LIMITS, WithoutCounter } from '@minomarkt/shared/limits';
import type { LimitName } from '@minomarkt/shared/limits';
import { captureException } from '@sentry/bun';
import { RateLimiterRedis } from 'rate-limiter-flexible';
import { createClient } from 'redis';

import { readEnvironment } from '../../environment.ts';

const MINUTE_IN_MS = 60_000;
const LONGEST_FIRST_CONNECT_IN_MS = 1000;
const LONGEST_ANSWER_IN_MS = 500;
const WAIT_WITHOUT_COUNTER_IN_SECONDS = 60;

const EVERYBODY = 'everybody';

export interface LimitAnswer {
    readonly allowed: boolean;
    readonly waitSeconds: number;
}

const ALLOWED: LimitAnswer = { allowed: true, waitSeconds: 0 };

const reportedInMinute = new Map<LimitName, number>();

let connectionFault: unknown;

async function connect() {
    const client = createClient({
        commandOptions: {
            rejectInFlight: true,
            timeout: LONGEST_ANSWER_IN_MS,
        },
        disableOfflineQueue: true,
        url: readEnvironment().REDIS_URL,
    });
    const keepFault = (fault: unknown): void => {
        connectionFault = fault;
    };
    client.on('error', keepFault);
    client.on('ready', () => {
        connectionFault = undefined;
    });
    await Promise.race([
        client.connect().catch(keepFault),
        wait(LONGEST_FIRST_CONNECT_IN_MS),
    ]);
    return client;
}

let connection: ReturnType<typeof connect> | undefined;

async function counterOf(name: LimitName): Promise<RateLimiterRedis> {
    connection ??= connect();
    return new RateLimiterRedis({
        duration: LIMITS[name].seconds,
        keyPrefix: `limit:${name}`,
        points: LIMITS[name].number,
        rejectIfRedisNotReady: true,
        storeClient: await connection,
        useRedisPackage: true,
    });
}

function keyOf(name: LimitName, subject: string): string {
    return createHmac('sha256', readEnvironment().PERSON_KEY)
        .update(`limit:${name}:${subject}`)
        .digest('hex');
}

function reportOncePerMinute(name: LimitName, fault: unknown): void {
    const minute = Math.floor(Date.now() / MINUTE_IN_MS);
    if (reportedInMinute.get(name) === minute) {
        return;
    }
    reportedInMinute.set(name, minute);
    captureException(
        new Error(`The limit ${name} could not be counted`, {
            cause: connectionFault ?? fault,
        }),
        { tags: { limit: name } },
    );
}

function refusedFor(milliseconds: number): LimitAnswer {
    return {
        allowed: false,
        waitSeconds: Math.max(1, Math.ceil(milliseconds / 1000)),
    };
}

export function answerWithoutCounter(
    name: LimitName,
    fault: unknown,
): LimitAnswer {
    reportOncePerMinute(name, fault);
    return LIMITS[name].withoutCounter === WithoutCounter.LetThrough
        ? ALLOWED
        : { allowed: false, waitSeconds: WAIT_WITHOUT_COUNTER_IN_SECONDS };
}

export async function countAttempt(
    name: LimitName,
    subject: string = EVERYBODY,
): Promise<LimitAnswer> {
    try {
        const counter = await counterOf(name);
        const { consumedPoints, msBeforeNext } = await counter.penalty(
            keyOf(name, subject),
        );
        return consumedPoints > LIMITS[name].number
            ? refusedFor(msBeforeNext)
            : ALLOWED;
    } catch (fault) {
        return answerWithoutCounter(name, fault);
    }
}

export async function isReached(
    name: LimitName,
    subject: string = EVERYBODY,
): Promise<LimitAnswer> {
    try {
        const counter = await counterOf(name);
        const count = await counter.get(keyOf(name, subject));
        return count !== null && count.consumedPoints >= LIMITS[name].number
            ? refusedFor(count.msBeforeNext)
            : ALLOWED;
    } catch (fault) {
        return answerWithoutCounter(name, fault);
    }
}

export async function giveBackAttempt(
    name: LimitName,
    subject: string,
): Promise<void> {
    try {
        const counter = await counterOf(name);
        await counter.reward(keyOf(name, subject));
    } catch (fault) {
        reportOncePerMinute(name, fault);
    }
}
