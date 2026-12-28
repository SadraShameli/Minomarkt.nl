import { WorkerMode } from '@minomarkt/medusa/src/environment';
import {
    type OpenedScope,
    openScope,
} from '@minomarkt/medusa/tests/open-scope';
import type { ShopMode } from '@minomarkt/shared/mode';
import { inject } from 'vitest';

import { copyPreparedDatabase, emptyRedis } from './databases.ts';
import { MEDUSA_FOLDER } from './places.ts';
import { Program } from './program.ts';
import type { Settings } from './run-command.ts';
import { medusaSettings } from './settings.ts';

export interface ShopChoices {
    readonly mode?: ShopMode;
    readonly settings?: Settings;
}

export interface StartedShop {
    readonly ask: (path: string, request?: RequestInit) => Promise<Response>;
    readonly publishableKey: string;
    readonly scope: OpenedScope['scope'];
    readonly server: Program;
    readonly settings: Settings;
    readonly stop: () => Promise<void>;
    readonly worker: Program;
}

async function stopAll(parts: readonly (() => Promise<void>)[]): Promise<void> {
    const results = await Promise.allSettled(parts.map((stop) => stop()));
    const faults = results.flatMap((result): unknown[] =>
        result.status === 'rejected' ? [result.reason] : [],
    );
    if (faults.length > 0) {
        throw new AggregateError(faults, 'The test shop did not stop.');
    }
}

export async function startShop({
    mode,
    settings: ownSettings,
}: ShopChoices = {}): Promise<StartedShop> {
    const { keys, outsideAddress, place, publishableKey } =
        inject('preparedShop');
    const settings: Settings = {
        ...medusaSettings({
            databaseAddress: await copyPreparedDatabase(place),
            keys,
            mode,
            outsideAddress,
            redisAddress: await emptyRedis(
                place,
                Number(process.env.VITEST_POOL_ID),
            ),
        }),
        ...ownSettings,
    };
    const stops: (() => Promise<void>)[] = [];
    try {
        const server = await Program.started('Medusa', settings);
        stops.push(() => server.stop());
        const worker = await Program.started('The worker', {
            ...settings,
            WORKER_MODE: WorkerMode.Worker,
        });
        stops.push(() => worker.stop());
        const opened = await openScope(MEDUSA_FOLDER, settings);
        stops.push(opened.close);
        return {
            ask: (path, request = {}) => {
                const headers = new Headers(request.headers);
                headers.set('x-publishable-api-key', publishableKey);
                headers.set('x-site-key', keys.SITE_KEY);
                return fetch(`${server.address}${path}`, {
                    ...request,
                    headers,
                });
            },
            publishableKey,
            scope: opened.scope,
            server,
            settings,
            stop: () => stopAll(stops),
            worker,
        };
    } catch (error) {
        await stopAll(stops);
        throw error;
    }
}
