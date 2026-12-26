const CONNECT_MILLISECONDS = 5_000;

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
