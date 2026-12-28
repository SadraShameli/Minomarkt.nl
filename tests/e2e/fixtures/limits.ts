import { createHmac } from 'node:crypto';

import type { LimitName } from '@minomarkt/shared/limits';

import { readSetting } from './settings.ts';

const SHARED_LIMITS = [
    'form_mail_total',
    'doubtful_form_mail',
    'admin_interaction',
    'admin_personal_data',
] as const;

export async function withLocalRedis<Result>(
    work: (redis: Bun.RedisClient) => Promise<Result>,
): Promise<Result> {
    const redis = new Bun.RedisClient(readSetting('REDIS_URL'));
    try {
        return await work(redis);
    } finally {
        redis.close();
    }
}

export function forgetSharedLimits(): Promise<void> {
    return withLocalRedis(async (redis) => {
        for (const limit of SHARED_LIMITS) {
            const keys = await redis.keys(`limit:${limit}:*`);
            await Promise.all(keys.map((key) => redis.del(key)));
        }
    });
}

export function limitKeyOf(name: LimitName, visitor: string): string {
    return createHmac('sha256', readSetting('PERSON_KEY'))
        .update(`limit:${name}:${visitor}`)
        .digest('hex');
}
