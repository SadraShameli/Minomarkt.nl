import { randomBytes } from 'node:crypto';

import { startOutside } from '@minomarkt/tests/fakes/outside/server';
import type { TestProject } from 'vitest/node';

import {
    type DatabasePlace,
    emptyRedis,
    makePreparedDatabase,
    readPlace,
    removeDatabases,
} from './databases.ts';
import { MEDUSA_FOLDER, SHOP_FOLDER } from './places.ts';
import { runCommand } from './run-command.ts';
import { medusaSettings, type ShopKeys } from './settings.ts';

const REDIS_DATABASE = 1;

export interface PreparedShop {
    readonly keys: ShopKeys;
    readonly outsideAddress: string;
    readonly place: DatabasePlace;
    readonly publishableKey: string;
}

declare module 'vitest' {
    export interface ProvidedContext {
        preparedShop: PreparedShop;
    }
}

function newKey(): string {
    return randomBytes(32).toString('hex');
}

function makeKeys(): ShopKeys {
    return {
        ALTCHA_SECRET: newKey(),
        COOKIE_SECRET: newKey(),
        JWT_SECRET: newKey(),
        MFA_ENCRYPTION_KEY: newKey(),
        PERSON_KEY: newKey(),
        SETTINGS_KEY: newKey(),
        SITE_KEY: newKey(),
    };
}

async function prepareShop(
    place: DatabasePlace,
): Promise<Omit<PreparedShop, 'outsideAddress'>> {
    const keys = makeKeys();
    const publishableKey = `pk_${newKey()}`;
    await runCommand('bun', ['run', 'make-files'], SHOP_FOLDER, {});
    await runCommand('bun', ['run', 'migrate'], MEDUSA_FOLDER, {
        ...medusaSettings({
            databaseAddress: await makePreparedDatabase(place),
            keys,
            redisAddress: await emptyRedis(place, REDIS_DATABASE),
        }),
        MEDUSA_PUBLISHABLE_KEY: publishableKey,
    });
    return { keys, place, publishableKey };
}

export default async function prepare(
    project: TestProject,
): Promise<() => Promise<void>> {
    const place = readPlace();
    const outside = startOutside({
        port: 0,
        redisAddress: `${place.redisAddress}/${REDIS_DATABASE}`,
    });
    const stop = async () => {
        await outside.stop();
        await removeDatabases(place);
    };
    try {
        project.provide('preparedShop', {
            ...(await prepareShop(place)),
            outsideAddress: outside.address,
        });
    } catch (error) {
        await stop();
        throw error;
    }
    return stop;
}
