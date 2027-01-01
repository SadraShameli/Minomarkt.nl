import { RedisClient, SQL } from 'bun';

import { readSetting } from './e2e/fixtures/settings.ts';

const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

export function localAddress(setting: string): URL {
    const address = new URL(readSetting(setting));
    if (!LOCAL.has(address.hostname)) {
        throw new Error(`${setting} must refer to the local test shop`);
    }
    return address;
}

export async function withCopy<Result>(
    source: URL,
    work: (address: string) => Promise<Result>,
): Promise<Result> {
    const admin = new URL('/postgres', source);
    await using sql = new SQL(admin.href, { max: 1 });
    const name = `gate_${crypto.randomUUID().replaceAll('-', '')}`;
    const original = decodeURIComponent(source.pathname.slice(1));
    await sql`create database ${sql(name)} template ${sql(original)}`;
    try {
        return await work(new URL(`/${name}`, source).href);
    } finally {
        await sql`drop database ${sql(name)} with (force)`;
    }
}

export async function withEmptyRedis<Result>(
    database: number,
    work: (address: string) => Promise<Result>,
): Promise<Result> {
    const address = localAddress('REDIS_URL');
    address.pathname = `/${database}`;
    const redis = new RedisClient(address.href);
    try {
        if (Number(await redis.send('DBSIZE', [])) !== 0) {
            throw new Error(
                `Redis database ${database} must be empty for the browser`,
            );
        }
        try {
            return await work(address.href);
        } finally {
            await redis.send('FLUSHDB', []);
        }
    } finally {
        redis.close();
    }
}
