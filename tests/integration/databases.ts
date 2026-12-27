import { randomBytes } from 'node:crypto';
import path from 'node:path';

import { chooseSubnet } from '@minomarkt/infra/local/project';
import { RedisClient } from 'bun';

import { findFreePort, LOCALHOST, SHOP_FOLDER } from './places.ts';
import { runCommand, type Settings } from './run-command.ts';

const COMPOSE_FILE = path.join(SHOP_FOLDER, 'infra/local/compose.yaml');
const PREPARED_DATABASE = 'medusa';

export interface DatabasePlace {
    readonly composeSettings: Settings;
    readonly postgresAddress: string;
    readonly project: string;
    readonly redisAddress: string;
}

function compose(
    place: DatabasePlace,
    ...parameters: readonly string[]
): Promise<string> {
    return runCommand(
        'docker',
        [
            'compose',
            '--file',
            COMPOSE_FILE,
            '--project-name',
            place.project,
            ...parameters,
        ],
        SHOP_FOLDER,
        place.composeSettings,
    );
}

function newPassword(): string {
    return randomBytes(24).toString('hex');
}

export async function choosePlace(): Promise<DatabasePlace> {
    const project =
        process.env.TESTS_PROJECT ??
        `shop-tests-${randomBytes(4).toString('hex')}`;
    const medusaPassword = newPassword();
    const postgresPort = await findFreePort();
    const redisPort = await findFreePort();
    return {
        composeSettings: {
            MEDUSA_DATABASE_PASSWORD: medusaPassword,
            PAYLOAD_DATABASE_PASSWORD: newPassword(),
            POSTGRES_PASSWORD: newPassword(),
            POSTGRES_PORT: String(postgresPort),
            REDIS_PORT: String(redisPort),
            SHOP_PROJECT: project,
            SHOP_SUBNET: await chooseSubnet(project),
        },
        postgresAddress: `postgres://medusa:${medusaPassword}@${LOCALHOST}:${postgresPort}`,
        project,
        redisAddress: `redis://${LOCALHOST}:${redisPort}`,
    };
}

export async function startDatabases(place: DatabasePlace): Promise<void> {
    await compose(place, 'up', '--detach', '--wait');
}

export async function removeDatabases(place: DatabasePlace): Promise<void> {
    await compose(place, 'down', '--volumes');
}

export function preparedDatabase(place: DatabasePlace): string {
    return `${place.postgresAddress}/${PREPARED_DATABASE}`;
}

export function askPreparedDatabase(
    place: DatabasePlace,
    question: string,
): Promise<string> {
    return compose(
        place,
        'exec',
        '--no-TTY',
        'postgres',
        'psql',
        '--username=postgres',
        `--dbname=${PREPARED_DATABASE}`,
        '--tuples-only',
        '--no-align',
        `--command=${question}`,
    );
}

export async function copyPreparedDatabase(
    place: DatabasePlace,
): Promise<string> {
    const name = `shop_${randomBytes(6).toString('hex')}`;
    await compose(
        place,
        'exec',
        '--no-TTY',
        'postgres',
        'createdb',
        '--username=postgres',
        '--owner=medusa',
        `--template=${PREPARED_DATABASE}`,
        name,
    );
    return `${place.postgresAddress}/${name}`;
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
    await compose(
        place,
        'exec',
        '--no-TTY',
        'redis',
        'redis-cli',
        '-n',
        String(database),
        'flushdb',
    );
    return `${place.redisAddress}/${database}`;
}
