import { setTimeout as wait } from 'node:timers/promises';

import { createClient } from 'redis';

const CONNECT_MILLISECONDS = 5000;
const LONGEST_FIRST_CONNECT_IN_MS = 1000;
const LONGEST_ANSWER_IN_MS = 500;

export async function withRedis<T>(
    address: string,
    work: (redis: Bun.RedisClient) => Promise<T>,
): Promise<T> {
    const redis = new Bun.RedisClient(address, {
        autoReconnect: false,
        connectionTimeout: CONNECT_MILLISECONDS,
        enableOfflineQueue: false,
    });
    try {
        await redis.connect();
        return await work(redis);
    } finally {
        redis.close();
    }
}

export async function connectRedis(
    url: string,
    keepFault: (fault: unknown) => void,
) {
    const client = createClient({
        commandOptions: {
            rejectInFlight: true,
            timeout: LONGEST_ANSWER_IN_MS,
        },
        disableOfflineQueue: true,
        url,
    });
    client.on('error', keepFault);
    client.on('ready', () => keepFault(undefined));
    await Promise.race([
        client.connect().catch(keepFault),
        wait(LONGEST_FIRST_CONNECT_IN_MS),
    ]);
    return client;
}
