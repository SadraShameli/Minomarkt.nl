import 'server-only';

import { setTimeout as wait } from 'node:timers/promises';

import { logger } from '@minomarkt/observability/logger';
import { unstable_cache } from 'next/cache';

const LONGEST_WAIT_MS = 2000;

interface Keeping {
    readonly endsKeeping?: (error: unknown) => boolean;
    readonly name: readonly [string, ...string[]];
    readonly seconds: number;
    readonly tags?: readonly string[];
}

interface Kept<Value> {
    readonly readAt: number;
    readonly value: Value;
}

export async function keep<Value>(
    { endsKeeping = () => false, name, seconds, tags = [] }: Keeping,
    read: () => Promise<Value>,
): Promise<Value> {
    const started: { reading?: Promise<Kept<Value>> } = {};

    async function readNow(): Promise<Kept<Value>> {
        const readAt = Date.now();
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
    if (Date.now() - kept.readAt < seconds * 1000) {
        return kept.value;
    }

    const renewed = (started.reading ?? readNow()).catch((error: unknown) => {
        if (endsKeeping(error)) {
            throw error;
        }
        logger.error(
            `What is kept of ${name[0]} was not renewed: ${error instanceof Error ? error.name : 'unknown'}`,
        );
        return kept;
    });
    const newest = await Promise.race([renewed, wait(LONGEST_WAIT_MS, kept)]);
    return newest.value;
}
