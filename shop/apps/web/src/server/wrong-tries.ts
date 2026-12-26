import 'server-only';

import { createHmac } from 'node:crypto';

import { type LimitName, LIMITS } from '@minomarkt/shared/limits';

import { environment } from '~/environment';

const CONNECT_MS = 1000;
const WAIT_WITHOUT_COUNTER_SECONDS = 60;

export interface Try {
    readonly giveBack: () => Promise<void>;
    readonly waitSeconds: number;
}

async function withRedis<Result>(
    work: (redis: Bun.RedisClient) => Promise<Result>,
): Promise<Result> {
    const redis = new Bun.RedisClient(environment.REDIS_URL, {
        autoReconnect: false,
        connectionTimeout: CONNECT_MS,
        enableOfflineQueue: false,
    });
    try {
        await redis.connect();
        return await work(redis);
    } finally {
        redis.close();
    }
}

function keyOf(name: LimitName, visitor: string): string {
    const person = createHmac('sha256', environment.PAYLOAD_SECRET)
        .update(`${name}:${visitor}`)
        .digest('hex');
    return `site-limit:${name}:${person}`;
}

export async function startTry(name: LimitName, visitor: string): Promise<Try> {
    const key = keyOf(name, visitor);
    const { number, seconds } = LIMITS[name];
    const giveBack = async () => {
        await withRedis(async (redis) => {
            if ((await redis.decr(key)) < 0) {
                await redis.del(key);
            }
        });
    };
    try {
        return await withRedis(async (redis) => {
            await redis.send('SET', [key, '0', 'EX', String(seconds), 'NX']);
            const count = await redis.incr(key);
            const waitSeconds =
                count > number ? Math.max(1, await redis.ttl(key)) : 0;
            return { giveBack, waitSeconds };
        });
    } catch (error) {
        console.error(`The limit ${name} could not be counted.`, error);
        return { giveBack, waitSeconds: WAIT_WITHOUT_COUNTER_SECONDS };
    }
}
