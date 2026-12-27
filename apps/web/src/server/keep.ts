import 'server-only';

import { setTimeout as wait } from 'node:timers/promises';

import { forNobody } from '@minomarkt/observability/caller';
import { captureError, logger } from '@minomarkt/observability/logger';
import { unstable_cache } from 'next/cache';

import { LONGEST_KEPT_MS } from '~/lib/longest-kept';

const LONGEST_WAIT_MS = 2000;
const REST_AFTER_FAULT_MS = 5000;

interface Keeping {
    readonly endsKeeping?: (error: unknown) => boolean;
    readonly isReported?: boolean;
    readonly name: readonly [string, ...string[]];
    readonly seconds: number;
    readonly tags?: readonly string[];
}

interface Kept<Value> {
    readonly readAt: number;
    readonly value: Value;
}

const readings = new Map<string, Promise<Kept<unknown>>>();

export function forgetReadings(): void {
    readings.clear();
}

function isReadingOf<Value>(
    reading: Promise<Kept<unknown>> | undefined,
): reading is Promise<Kept<Value>> {
    return reading !== undefined;
}

function share(key: string, reading: Promise<Kept<unknown>>): void {
    const forget = () => {
        if (readings.get(key) === reading) {
            readings.delete(key);
        }
    };
    readings.set(key, reading);
    reading.then(forget, () => setTimeout(forget, REST_AFTER_FAULT_MS));
}

function noteOld(name: string, error: unknown, isReported: boolean): void {
    const text = `What is kept of ${name} was not renewed`;
    if (isReported) {
        logger.error(text);
        return;
    }
    captureError(new Error(text, { cause: error }), { tag: 'kept' });
}

async function readKeeping<Value>(
    {
        endsKeeping = () => false,
        isReported = false,
        name,
        seconds,
        tags = [],
    }: Keeping,
    read: () => Promise<Value>,
): Promise<Value> {
    const key = JSON.stringify(name);
    const started: { reading?: Promise<Kept<Value>> } = {};

    async function readNow(): Promise<Kept<Value>> {
        const readAt = Date.now();
        return { readAt, value: await read() };
    }

    function readOnce(): Promise<Kept<Value>> {
        const running = readings.get(key);
        if (isReadingOf<Value>(running)) {
            return running;
        }
        started.reading = readNow();
        share(key, started.reading);
        return started.reading;
    }

    const kept = await unstable_cache(readOnce, [...name], {
        revalidate: seconds,
        tags: [...tags],
    })();
    const age = Date.now() - kept.readAt;
    if (age < Math.max(seconds * 1000, LONGEST_KEPT_MS)) {
        started.reading?.catch((error: unknown) => {
            noteOld(name[0], error, isReported);
        });
        return kept.value;
    }

    const renewed = (started.reading ?? readOnce()).catch((error: unknown) => {
        if (endsKeeping(error)) {
            throw error;
        }
        if (started.reading !== undefined) {
            noteOld(name[0], error, isReported);
        }
        return kept;
    });
    const newest = await Promise.race([renewed, wait(LONGEST_WAIT_MS, kept)]);
    return newest.value;
}

export function keep<Value>(
    keeping: Keeping,
    read: () => Promise<Value>,
): Promise<Value> {
    return forNobody(() => readKeeping(keeping, read));
}
