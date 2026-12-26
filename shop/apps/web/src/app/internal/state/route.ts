import { readMode } from '@minomarkt/shared/mode';
import { connection } from 'next/server';

import { environment } from '~/environment';

const CONNECT_SECONDS = 5;

export async function GET(): Promise<Response> {
    await connection();
    const [database, redis] = await Promise.all([
        answers(askDatabase()),
        answers(askRedis()),
    ]);
    return Response.json(
        {
            commit: process.env.SHOP_COMMIT || null,
            mode: readMode(),
            database,
            redis,
        },
        { headers: { 'cache-control': 'no-store' } },
    );
}

async function askDatabase(): Promise<void> {
    await using database = new Bun.SQL(environment.PAYLOAD_DATABASE_URL, {
        connectionTimeout: CONNECT_SECONDS,
        max: 1,
    });
    await database`SELECT 1`;
}

async function askRedis(): Promise<void> {
    const redis = new Bun.RedisClient(environment.REDIS_URL, {
        autoReconnect: false,
        connectionTimeout: CONNECT_SECONDS * 1000,
        enableOfflineQueue: false,
    });
    try {
        await redis.connect();
        await redis.ping();
    } finally {
        redis.close();
    }
}

function answers(question: Promise<unknown>): Promise<boolean> {
    return question.then(
        () => true,
        () => false,
    );
}
