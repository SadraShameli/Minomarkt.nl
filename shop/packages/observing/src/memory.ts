import { readFile } from 'node:fs/promises';

import { withRedis } from './redis.ts';

const FOLDER = '/sys/fs/cgroup';
const KEY_START = 'memory:';
const KEEP_SECONDS = 60;
const TIME_BETWEEN_NOTES = 20_000;

export const NOTING_PROGRAMS = ['medusa', 'render', 'web', 'worker'] as const;

export function shareOfLimit(
    used: string,
    limit: string,
    details: string,
): number | null {
    const most = Number(limit);
    if (!Number.isFinite(most) || most <= 0) {
        return null;
    }
    const canGoAway = Number(/^inactive_file (\d+)$/m.exec(details)?.[1] ?? 0);
    return (Number(used) - canGoAway) / most;
}

async function readOwnShare(): Promise<number | null> {
    try {
        const [used, limit, details] = await Promise.all(
            ['memory.current', 'memory.max', 'memory.stat'].map((file) =>
                readFile(`${FOLDER}/${file}`, 'utf8'),
            ),
        );
        return shareOfLimit(used ?? '', limit ?? '', details ?? '');
    } catch {
        return null;
    }
}

export async function followMemory(
    program: string,
    redisAddress: string,
): Promise<void> {
    if ((await readOwnShare()) === null) {
        return;
    }
    const note = async (): Promise<void> => {
        const share = await readOwnShare();
        try {
            await withRedis(redisAddress, (redis) =>
                redis.set(
                    `${KEY_START}${program}`,
                    String(share ?? 0),
                    'EX',
                    KEEP_SECONDS,
                ),
            );
        } catch {
            console.error('The use of memory could not be noted');
        }
        setTimeout(() => void note(), TIME_BETWEEN_NOTES).unref();
    };
    await note();
}

export async function readMemoryShares(
    redis: Bun.RedisClient,
): Promise<readonly number[]> {
    const texts = await Promise.all(
        NOTING_PROGRAMS.map((program) => redis.get(`${KEY_START}${program}`)),
    );
    return texts.flatMap((text) => (text === null ? [] : [Number(text)]));
}

export async function readRedisMemory(redis: Bun.RedisClient): Promise<number> {
    const info = String(await redis.send('INFO', ['memory']));
    const used = /^used_memory_rss:(\d+)/m.exec(info)?.[1];
    if (used === undefined) {
        throw new Error('Redis does not tell its memory');
    }
    return Number(used);
}
