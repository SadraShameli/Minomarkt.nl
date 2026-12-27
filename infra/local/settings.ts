import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { chmod, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseEnv } from 'node:util';

import { ShopMode } from '@minomarkt/shared/mode';

import { keptFolder } from './kept.ts';
import { outsideSettings } from './outside/server.ts';
import { choosePorts, type PortName, type Ports } from './ports.ts';

const FILE = path.resolve(import.meta.dirname, '../../.env.local');

const KEY_BYTES = 32;
const SIGN_IN_BYTES = 6;

function addressesOf(
    ports: Ports,
    medusaPassword: string,
    payloadPassword: string,
) {
    const database = `127.0.0.1:${ports.POSTGRES_PORT}`;
    return {
        DASHBOARD_ADDRESS: `https://localhost:${ports.GATEWAY_DASHBOARD_PORT}`,
        MEDUSA_DATABASE_URL: `postgres://medusa:${medusaPassword}@${database}/medusa`,
        MEDUSA_URL: `http://127.0.0.1:${ports.MEDUSA_PORT}`,
        MOLLIE_API_ENDPOINT: `http://localhost:${ports.MOLLIE_PORT}/v2/`,
        PAYLOAD_DATABASE_URL: `postgres://payload:${payloadPassword}@${database}/payload`,
        REDIS_URL: `redis://127.0.0.1:${ports.REDIS_PORT}`,
        RENDER_URL: `http://127.0.0.1:${ports.RENDER_PORT}`,
        SITE_ADDRESS: `https://localhost:${ports.GATEWAY_SITE_PORT}`,
        SITE_URL: `http://localhost:${ports.SITE_PORT}`,
        TELEGRAM_API_ROOT: `http://localhost:${ports.TELEGRAM_PORT}`,
        ...outsideSettings(`http://localhost:${ports.OUTSIDE_PORT}`),
    };
}

function keysOf(kept: Readonly<Record<string, string>>) {
    const made = (name: string, bytes: number): string =>
        kept[name] ?? randomBytes(bytes).toString('hex');
    return {
        POSTGRES_PASSWORD: made('POSTGRES_PASSWORD', KEY_BYTES),
        MEDUSA_DATABASE_PASSWORD: made('MEDUSA_DATABASE_PASSWORD', KEY_BYTES),
        PAYLOAD_DATABASE_PASSWORD: made('PAYLOAD_DATABASE_PASSWORD', KEY_BYTES),
        SITE_KEY: made('SITE_KEY', KEY_BYTES),
        SETTINGS_KEY: made('SETTINGS_KEY', KEY_BYTES),
        PERSON_KEY: made('PERSON_KEY', KEY_BYTES),
        JWT_SECRET: made('JWT_SECRET', KEY_BYTES),
        COOKIE_SECRET: made('COOKIE_SECRET', KEY_BYTES),
        MFA_ENCRYPTION_KEY: made('MFA_ENCRYPTION_KEY', KEY_BYTES),
        PAYLOAD_SECRET: made('PAYLOAD_SECRET', KEY_BYTES),
        ALTCHA_SECRET: made('ALTCHA_SECRET', KEY_BYTES),
        LOCAL_OWNER_PASSWORD: made('LOCAL_OWNER_PASSWORD', SIGN_IN_BYTES),
        LOCAL_STAFF_PASSWORD: made('LOCAL_STAFF_PASSWORD', SIGN_IN_BYTES),
        LOCAL_CUSTOMER_PASSWORD: made('LOCAL_CUSTOMER_PASSWORD', SIGN_IN_BYTES),
    };
}

export function readKept(file = FILE): Readonly<Record<string, string>> {
    const kept = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
    return Object.fromEntries(
        Object.entries(kept).flatMap(([name, value]) =>
            value ? [[name, value]] : [],
        ),
    );
}

export async function keepSettings(
    settings: Readonly<Record<string, string>>,
    file = FILE,
): Promise<void> {
    let text = existsSync(file) ? readFileSync(file, 'utf8') : '';
    for (const [name, value] of Object.entries(settings)) {
        const line = `${name}=${value}`;
        const known = new RegExp(`^${name}=.*$`, 'm');
        if (known.test(text)) {
            text = text.replace(known, () => line);
        } else {
            const start =
                text === '' || text.endsWith('\n') ? text : `${text}\n`;
            text = `${start}${line}\n`;
        }
    }
    await writeFile(file, text, { mode: 0o600 });
    await chmod(file, 0o600);
}

function portTexts(ports: Ports): Readonly<Record<PortName, string>> {
    return {
        POSTGRES_PORT: String(ports.POSTGRES_PORT),
        REDIS_PORT: String(ports.REDIS_PORT),
        SITE_PORT: String(ports.SITE_PORT),
        MEDUSA_PORT: String(ports.MEDUSA_PORT),
        WORKER_PORT: String(ports.WORKER_PORT),
        RENDER_PORT: String(ports.RENDER_PORT),
        GATEWAY_SITE_PORT: String(ports.GATEWAY_SITE_PORT),
        GATEWAY_DASHBOARD_PORT: String(ports.GATEWAY_DASHBOARD_PORT),
        MOLLIE_PORT: String(ports.MOLLIE_PORT),
        OUTSIDE_PORT: String(ports.OUTSIDE_PORT),
        TELEGRAM_PORT: String(ports.TELEGRAM_PORT),
    };
}

export async function prepareSettings(file = FILE) {
    const kept = readKept(file);
    const ports = await choosePorts(kept);
    const keys = keysOf(kept);
    const settings = {
        SHOP_MODE: ShopMode.Local,
        ...portTexts(ports),
        ...keys,
        ...addressesOf(
            ports,
            keys.MEDUSA_DATABASE_PASSWORD,
            keys.PAYLOAD_DATABASE_PASSWORD,
        ),
        WORKER_MODE: 'server',
        MEDUSA_DISABLE_TELEMETRY: 'true',
        MEASUREMENTS_FOLDER: keptFolder('measurements'),
        PHOTOS_FOLDER: keptFolder('photos'),
    };
    await keepSettings(settings, file);
    return { ...kept, ...settings };
}

export type LocalSettings = Awaited<ReturnType<typeof prepareSettings>>;
