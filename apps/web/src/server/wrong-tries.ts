import 'server-only';

import { createHmac } from 'node:crypto';

import {
    LimitCounters,
    secondsToWait,
} from '@minomarkt/observability/limit-counters';
import { captureRepeated } from '@minomarkt/observability/logger';
import { visitorOf } from '@minomarkt/observability/visitor';
import { type LimitName, LIMITS } from '@minomarkt/shared/limits';

import { environment } from '~/environment';

const WAIT_WITHOUT_COUNTER_SECONDS = 60;

export interface Try {
    readonly giveBack: () => Promise<void>;
    readonly waitSeconds: number;
}

const counters = new LimitCounters(() => ({
    address: environment.REDIS_URL,
    prefix: 'site-limit',
}));

function keyOf(name: LimitName, visitor: string): string {
    return createHmac('sha256', environment.PAYLOAD_SECRET)
        .update(`${name}:${visitorOf(visitor, name) ?? visitor}`)
        .digest('hex');
}

export async function startTry(name: LimitName, visitor: string): Promise<Try> {
    const key = keyOf(name, visitor);
    const giveBack = () => counters.giveBack(name, key);
    try {
        const counter = await counters.counterOf(name);
        const { consumedPoints, msBeforeNext } = await counter.penalty(key);
        const waitSeconds =
            consumedPoints > LIMITS[name].number
                ? secondsToWait(msBeforeNext)
                : 0;
        return { giveBack, waitSeconds };
    } catch (error) {
        captureRepeated(
            new Error(`The limit ${name} could not be counted`, {
                cause: error,
            }),
            { tag: 'limits' },
        );
        return { giveBack, waitSeconds: WAIT_WITHOUT_COUNTER_SECONDS };
    }
}
