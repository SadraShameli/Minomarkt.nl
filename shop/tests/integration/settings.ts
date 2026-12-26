import { ShopMode } from '@minomarkt/shared/mode';

import { WorkerMode } from '../../apps/medusa/src/environment.ts';
import { LOCALHOST } from './places.ts';
import type { Settings } from './run-command.ts';

const NOBODY_ANSWERS = `http://${LOCALHOST}:9`;

export type ShopKeys = Readonly<
    Record<
        | 'ALTCHA_SECRET'
        | 'COOKIE_SECRET'
        | 'JWT_SECRET'
        | 'MFA_ENCRYPTION_KEY'
        | 'PERSON_KEY'
        | 'SETTINGS_KEY'
        | 'SITE_KEY',
        string
    >
>;

export interface MedusaPlace {
    readonly databaseAddress: string;
    readonly keys: ShopKeys;
    readonly mode?: ShopMode;
    readonly redisAddress: string;
}

export function medusaSettings({
    databaseAddress,
    keys,
    mode = ShopMode.Local,
    redisAddress,
}: MedusaPlace): Settings {
    return {
        ...keys,
        DASHBOARD: 'off',
        DASHBOARD_ADDRESS: NOBODY_ANSWERS,
        MEDUSA_DATABASE_URL: databaseAddress,
        NODE_ENV: 'production',
        REDIS_URL: redisAddress,
        RENDER_URL: NOBODY_ANSWERS,
        SHOP_MODE: mode,
        SITE_ADDRESS: NOBODY_ANSWERS,
        SITE_URL: NOBODY_ANSWERS,
        TEST_RECEIVERS: '',
        TZ: 'UTC',
        WORKER_MODE: WorkerMode.Server,
        ...(mode === ShopMode.Local && {
            MOLLIE_API_ENDPOINT: NOBODY_ANSWERS,
        }),
    };
}
