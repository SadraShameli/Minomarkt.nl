import { setTimeout as wait } from 'node:timers/promises';

import { ShopMode } from '@minomarkt/shared/mode';
import { RedisClient } from 'bun';
import { z } from 'zod';

import { readCommit } from '../commit.ts';

const LONGEST_ANSWER = 10_000;
const LONGEST_SILENCE = 90_000;
const TIME_BETWEEN_LOOKS = 5000;
const WORKER_STATE = 'state:worker';

const settings = z
    .object({
        MEDUSA_URL: z.url(),
        REDIS_URL: z.url(),
        RENDER_URL: z.url(),
        SITE_KEY: z.string().min(1),
        SITE_URL: z.url(),
    })
    .parse(process.env);

const stateSchema = z.object({
    commit: z.string().nullable(),
    database: z.boolean().default(true),
    mode: z.enum(ShopMode),
    redis: z.boolean().default(true),
});

async function askProgram(address: string): Promise<unknown> {
    const answer = await fetch(new URL('/internal/state', address), {
        headers: { 'x-site-key': settings.SITE_KEY },
        signal: AbortSignal.timeout(LONGEST_ANSWER),
    });
    if (!answer.ok) {
        throw new Error(`antwoordt met ${answer.status}`);
    }
    return answer.json();
}

async function askWorker(): Promise<unknown> {
    const redis = new RedisClient(settings.REDIS_URL, {
        autoReconnect: false,
        connectionTimeout: LONGEST_ANSWER,
        enableOfflineQueue: false,
    });
    try {
        await redis.connect();
        const end = Date.now() + LONGEST_SILENCE;
        let state = await redis.get(WORKER_STATE);
        while (state === null && Date.now() < end) {
            await wait(TIME_BETWEEN_LOOKS);
            state = await redis.get(WORKER_STATE);
        }
        if (state === null) {
            throw new Error('schrijft niet op dat hij draait');
        }
        return JSON.parse(state);
    } finally {
        redis.close();
    }
}

async function findFaults(
    wanted: string,
    ask: () => Promise<unknown>,
): Promise<readonly string[]> {
    try {
        const state = stateSchema.parse(await ask());
        return [
            ...(state.commit === wanted
                ? []
                : [`draait op versie ${state.commit ?? 'onbekend'}`]),
            ...(state.mode === ShopMode.Live ? ['staat op live'] : []),
            ...(state.database ? [] : ['bereikt de database niet']),
            ...(state.redis ? [] : ['bereikt Redis niet']),
        ];
    } catch (error) {
        return [error instanceof Error ? error.message : String(error)];
    }
}

const commit = await readCommit();
const programs = {
    Site: () => askProgram(settings.SITE_URL),
    Medusa: () => askProgram(settings.MEDUSA_URL),
    Worker: askWorker,
    Render: () => askProgram(settings.RENDER_URL),
};

const faults = await Promise.all(
    Object.entries(programs).map(async ([name, ask]) => {
        const found = await findFaults(commit, ask);
        return found.map((fault) => `${name}: ${fault}`);
    }),
);
const lines = faults.flat();
if (lines.length > 0) {
    console.error(lines.join('\n'));
    process.exitCode = 1;
} else {
    console.log(`Alle programma's draaien op versie ${commit}.`);
}
