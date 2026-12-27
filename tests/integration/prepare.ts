import { randomBytes } from 'node:crypto';

import { startOutside } from '@minomarkt/infra/local/outside/server';
import type { TestProject } from 'vitest/node';

import {
    askPreparedDatabase,
    choosePlace,
    type DatabasePlace,
    preparedDatabase,
    removeDatabases,
    startDatabases,
} from './databases.ts';
import { MEDUSA_FOLDER, SHOP_FOLDER } from './places.ts';
import { runCommand } from './run-command.ts';
import { medusaSettings, type ShopKeys } from './settings.ts';

const FIND_PUBLISHABLE_KEY =
    "SELECT token FROM api_key WHERE type = 'publishable' AND revoked_at IS NULL AND deleted_at IS NULL LIMIT 1";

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
    await startDatabases(place);
    const keys = makeKeys();
    if (process.env.FILES_ARE_MADE !== 'yes') {
        await runCommand('bun', ['run', 'make-files'], SHOP_FOLDER, {});
    }
    await runCommand(
        'bun',
        [
            '--bun',
            'medusa',
            'db:migrate',
            '--execute-safe-links',
            '--execute-safe-search',
        ],
        MEDUSA_FOLDER,
        medusaSettings({
            databaseAddress: preparedDatabase(place),
            keys,
            redisAddress: `${place.redisAddress}/0`,
        }),
    );
    const publishableKey = await askPreparedDatabase(
        place,
        FIND_PUBLISHABLE_KEY,
    );
    if (publishableKey === '') {
        throw new Error(
            'The new shop has no publishable key. shop-base.ts makes it.',
        );
    }
    return { keys, place, publishableKey };
}

export default async function prepare(
    project: TestProject,
): Promise<() => Promise<void>> {
    const place = await choosePlace();
    const outside = startOutside({
        port: 0,
        redisAddress: `${place.redisAddress}/0`,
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
