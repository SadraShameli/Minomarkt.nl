import 'server-only';

import { setTimeout as wait } from 'node:timers/promises';

import { forNobody } from '@minomarkt/observability/caller';
import { captureError, logger } from '@minomarkt/observability/logger';
import { unstable_cache } from 'next/cache';

import { LONGEST_KEPT_MS } from '~/lib/longest-kept';
import { presentMoment } from '~/lib/present-moment';

import { outsidePage } from './outside-page';

const LONGEST_WAIT_MS = 2000;
const REST_AFTER_FAULT_MS = 5000;
const MOST_OPENED = 300;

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

interface Stored {
    readonly readAt: number;
    readonly text: string;
}

interface Opened<Value> {
    readonly text: string;
    readonly value: Value;
}

interface Refusal {
    readonly error: unknown;
    readonly readAt: number;
}

const refusals = new Map<string, Refusal>();
const readings = new Map<string, Promise<Kept<unknown>>>();
const opened = new Map<string, Opened<unknown>>();

export function forgetReadings(): void {
    readings.clear();
    refusals.clear();
}

function isReadingOf<Value>(
    reading: Promise<Kept<unknown>> | undefined,
): reading is Promise<Kept<Value>> {
    return reading !== undefined;
}

function isOpenedAs<Value>(
    present: Opened<unknown>,
    text: string,
): present is Opened<Value> {
    return present.text === text;
}

function open(text: string): Opened<unknown> {
    const value: unknown = JSON.parse(text, (_name, part: unknown) =>
        Object.freeze(part),
    );
    return { text, value };
}

function openOnce(key: string, text: string): Opened<unknown> {
    const known = opened.get(key);
    const present = known?.text === text ? known : open(text);
    opened.delete(key);
    opened.set(key, present);
    if (opened.size > MOST_OPENED) {
        const [oldest = key] = opened.keys();
        opened.delete(oldest);
    }
    return present;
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
    outsidePage(() => {
        if (isReported) {
            logger.error(text);
            return;
        }
        captureError(new Error(text, { cause: error }), { tag: 'kept' });
    });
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
        const readAt = presentMoment();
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

    async function readAsText(): Promise<Stored> {
        const { readAt, value } = await readOnce();
        return { readAt, text: JSON.stringify(value) };
    }

    const { readAt, text } = await unstable_cache(readAsText, [...name], {
        revalidate: seconds,
        tags: [...tags],
    })();
    const present = openOnce(key, text);
    if (!isOpenedAs<Value>(present, text)) {
        throw new Error(`What is kept of ${name[0]} was opened wrongly`);
    }
    const kept: Kept<Value> = { readAt, value: present.value };
    const age = presentMoment() - kept.readAt;
    if (age < Math.max(seconds * 1000, LONGEST_KEPT_MS)) {
        refusals.delete(key);
        started.reading?.catch((error: unknown) => {
            noteOld(name[0], error, isReported);
        });
        return kept.value;
    }

    const refusal = refusals.get(key);
    if (!started.reading && refusal?.readAt === kept.readAt) {
        if (endsKeeping(refusal.error)) {
            throw refusal.error;
        }
        return kept.value;
    }

    const renewed = (started.reading ?? readOnce()).catch((error: unknown) => {
        refusals.set(key, { error, readAt: kept.readAt });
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

export function keep<Value extends object | string | number | boolean | null>(
    keeping: Keeping,
    read: () => Promise<Value>,
): Promise<Value> {
    return forNobody(() => readKeeping(keeping, read));
}
