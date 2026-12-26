import { readEnvironment } from '../environment';

const CONNECT_MILLISECONDS = 5_000;

export async function withRedis<T>(
    work: (redis: Bun.RedisClient) => Promise<T>,
): Promise<T> {
    const redis = new Bun.RedisClient(readEnvironment().REDIS_URL, {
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
