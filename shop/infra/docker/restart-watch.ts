import { RedisClient } from 'bun';
import { z } from 'zod';

import { programSchema, RestartTurn, ShopProgram } from './restart-turn.ts';

const LOOK_MILLISECONDS = 10_000;
const ANSWER_MILLISECONDS = 5_000;

const ALIVE_PATHS: Readonly<Record<ShopProgram, string>> = {
    worker: '/health',
    web: '/internal/alive',
    medusa: '/health',
};

const settingsSchema = z.object({
    PORT: z.coerce.number().int().min(1).max(65535),
    REDIS_URL: z.string().min(1),
    SHOP_PROGRAM: programSchema,
    SITE_KEY: z.string().min(1),
});

const settings = readSettings();
const turn = new RestartTurn({
    isAlive,
    now: Date.now,
    program: settings.SHOP_PROGRAM,
    stop: () => process.kill(process.pid, 'SIGTERM'),
});
let failing = false;

lookAgainAfter(0);

function lookAgainAfter(milliseconds: number): void {
    setTimeout(() => void look(), milliseconds).unref();
}

async function look(): Promise<void> {
    try {
        await askRedis();
        failing = false;
    } catch (error) {
        if (!failing) {
            console.error(
                'The restart mark cannot be read; trying again',
                error instanceof Error ? error.message : typeof error,
            );
        }
        failing = true;
    }
    lookAgainAfter(LOOK_MILLISECONDS);
}

async function askRedis(): Promise<void> {
    const redis = new RedisClient(settings.REDIS_URL, {
        autoReconnect: false,
        connectionTimeout: ANSWER_MILLISECONDS,
        enableOfflineQueue: false,
    });
    try {
        await redis.connect();
        await turn.look(redis);
    } finally {
        redis.close();
    }
}

async function isAlive(): Promise<boolean> {
    const path = ALIVE_PATHS[settings.SHOP_PROGRAM];
    try {
        const answer = await fetch(`http://127.0.0.1:${settings.PORT}${path}`, {
            headers: { 'x-site-key': settings.SITE_KEY },
            signal: AbortSignal.timeout(ANSWER_MILLISECONDS),
        });
        return answer.ok;
    } catch {
        return false;
    }
}

function readSettings(): z.infer<typeof settingsSchema> {
    const result = settingsSchema.safeParse(process.env);
    if (!result.success) {
        const names = new Set(
            result.error.issues.map((issue) => issue.path.join('.')),
        );
        throw new Error(
            `Missing or wrong settings: ${[...names].join(', ')}`,
        );
    }
    return result.data;
}
