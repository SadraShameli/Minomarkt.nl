import { WorkerMode } from '@minomarkt/medusa/src/environment';
import { ShopMode } from '@minomarkt/shared/mode';
import { outsideSettings } from '@minomarkt/tests/fakes/outside/settings';

import { LOCALHOST } from './places.ts';
import type { Settings } from './run-command.ts';

const NOBODY_ANSWERS = `http://${LOCALHOST}:9`;

export type ShopKeys = Readonly<
    Record<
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
    readonly outsideAddress?: string;
    readonly redisAddress: string;
}

export function medusaSettings({
    databaseAddress,
    keys,
    mode = ShopMode.Local,
    outsideAddress,
    redisAddress,
}: MedusaPlace): Settings {
    return {
        ...keys,
        BREVO_API_ROOT: '',
        GOOGLE_API_ROOT: '',
        ...(mode === ShopMode.Local &&
            outsideAddress !== undefined &&
            outsideSettings(outsideAddress)),
        DASHBOARD: 'off',
        CMS_ADDRESS: NOBODY_ANSWERS,
        DASHBOARD_ADDRESS: NOBODY_ANSWERS,
        MEDUSA_DATABASE_URL: databaseAddress,
        MOLLIE_API_ENDPOINT: mode === ShopMode.Local ? NOBODY_ANSWERS : '',
        NODE_ENV: 'production',
        REDIS_URL: redisAddress,
        RENDER_URL: NOBODY_ANSWERS,
        SHOP_MODE: mode,
        SITE_ADDRESS: NOBODY_ANSWERS,
        SITE_URL: NOBODY_ANSWERS,
        TELEGRAM_API_ROOT: '',
        TEST_RECEIVERS: '',
        TZ: 'UTC',
        WORKER_MODE: WorkerMode.Server,
    };
}
