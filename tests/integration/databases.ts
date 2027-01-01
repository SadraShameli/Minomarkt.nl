import { randomBytes } from 'node:crypto';

import { RedisClient, SQL } from 'bun';

const PREPARED_DATABASE = 'tests';

export interface DatabasePlace {
    readonly postgresAddress: string;
    readonly redisAddress: string;
}

function readAddress(name: string): string {
    const address = process.env[name];
    if (address === undefined || address === '') {
        throw new Error(`${name} is missing. Copy .env.example to .env.`);
    }
    return address;
}

export function readPlace(): DatabasePlace {
    return {
        postgresAddress: readAddress('MEDUSA_DATABASE_URL'),
        redisAddress: readAddress('REDIS_URL'),
    };
}

function addressOf({ postgresAddress }: DatabasePlace, name: string): string {
    const address = new URL(postgresAddress);
    address.pathname = `/${name}`;
    return address.href;
}

async function dropDatabases(sql: SQL): Promise<void> {
    const found: { datname: string }[] = await sql`
        SELECT datname FROM pg_database
        WHERE datname = ${PREPARED_DATABASE} OR datname LIKE 'tests\\_%'
    `;
    for (const { datname } of found) {
        await sql`DROP DATABASE ${sql(datname)} WITH (FORCE)`;
    }
}

export async function makePreparedDatabase(
    place: DatabasePlace,
): Promise<string> {
    await using sql = new SQL(addressOf(place, 'postgres'), { max: 1 });
    await dropDatabases(sql);
    await sql`CREATE DATABASE ${sql(PREPARED_DATABASE)}`;
    return addressOf(place, PREPARED_DATABASE);
}

export async function copyPreparedDatabase(
    place: DatabasePlace,
): Promise<string> {
    const name = `${PREPARED_DATABASE}_${randomBytes(6).toString('hex')}`;
    await using sql = new SQL(addressOf(place, 'postgres'), { max: 1 });
    await sql`
        CREATE DATABASE ${sql(name)} TEMPLATE ${sql(PREPARED_DATABASE)}
    `;
    return addressOf(place, name);
}

export async function makeEmptyDatabase(place: DatabasePlace): Promise<string> {
    const name = `${PREPARED_DATABASE}_${randomBytes(6).toString('hex')}`;
    await using sql = new SQL(addressOf(place, 'postgres'), { max: 1 });
    await sql`CREATE DATABASE ${sql(name)}`;
    return addressOf(place, name);
}

export async function removeDatabases(place: DatabasePlace): Promise<void> {
    await using sql = new SQL(addressOf(place, 'postgres'), { max: 1 });
    await dropDatabases(sql);
}

export async function freeLocks(redisAddress: string): Promise<void> {
    const redis = new RedisClient(redisAddress);
    try {
        for (const key of await redis.keys('medusa_lock:*')) {
            await redis.del(key);
        }
    } finally {
        redis.close();
    }
}

export async function emptyRedis(
    place: DatabasePlace,
    database: number,
): Promise<string> {
    const address = `${place.redisAddress}/${database}`;
    const redis = new RedisClient(address);
    try {
        await redis.send('FLUSHDB', []);
    } finally {
        redis.close();
    }
    return address;
}
