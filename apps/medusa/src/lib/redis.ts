import { withRedis as withRedisAt } from '@minomarkt/observability/redis';

import { readEnvironment } from '../environment';

export function withRedis<T>(
    work: (redis: Bun.RedisClient) => Promise<T>,
): Promise<T> {
    return withRedisAt(readEnvironment().REDIS_URL, work);
}
