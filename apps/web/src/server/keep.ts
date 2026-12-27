import 'server-only';

import { setTimeout as wait } from 'node:timers/promises';

import { logger } from '@minomarkt/observability/logger';
import { unstable_cache } from 'next/cache';

import { LONGEST_KEPT_MS } from '~/lib/longest-kept';
import { presentMoment } from '~/lib/present-moment';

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

function report(name: string, error: unknown): void {
    logger.error(
        `What is kept of ${name} was not renewed: ${error instanceof Error ? error.name : 'unknown'}`,
    );
}

export async function keep<Value>(
    { endsKeeping = () => false, name, seconds, tags = [] }: Keeping,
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
    const age = presentMoment() - kept.readAt;
    if (age < Math.max(seconds * 1000, LONGEST_KEPT_MS)) {
        started.reading?.catch((error: unknown) => {
            report(name[0], error);
        });
        return kept.value;
    }

    const renewed = (started.reading ?? readNow()).catch((error: unknown) => {
        if (endsKeeping(error)) {
            throw error;
        }
        report(name[0], error);
        return kept;
    });
    const newest = await Promise.race([renewed, wait(LONGEST_WAIT_MS, kept)]);
    return newest.value;
}
