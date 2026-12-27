import 'server-only';

import { setTimeout as wait } from 'node:timers/promises';

import { forNobody } from '@minomarkt/observability/caller';
import { captureError, logger } from '@minomarkt/observability/logger';
import { unstable_cache } from 'next/cache';

import { LONGEST_KEPT_MS } from '~/lib/longest-kept';
import { presentMoment } from '~/lib/present-moment';

const LONGEST_WAIT_MS = 2000;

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

interface Refusal {
    readonly error: unknown;
    readonly readAt: number;
}

const refusals = new Map<string, Refusal>();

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
    const started: { reading?: Promise<Kept<Value>> } = {};

    async function readNow(): Promise<Kept<Value>> {
        const readAt = presentMoment();
        return { readAt, value: await read() };
    }

    const kept = await unstable_cache(
        () => {
            started.reading = readNow();
            return started.reading;
        },
        [...name],
        { revalidate: seconds, tags: [...tags] },
    )();
    const key = JSON.stringify(name);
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

    const renewed = (started.reading ?? readNow()).catch((error: unknown) => {
        refusals.set(key, { error, readAt: kept.readAt });
        if (endsKeeping(error)) {
            throw error;
        }
        noteOld(name[0], error, isReported);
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
