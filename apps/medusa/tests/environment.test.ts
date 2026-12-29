import { ShopMode } from '@minomarkt/shared/mode';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Dashboard, readEnvironment, WorkerMode } from '~/environment';

const KEY = 'invented-key-with-enough-characters';

const complete = {
    WORKER_MODE: WorkerMode.Server,
    MEDUSA_DATABASE_URL: 'postgres://medusa:invented@127.0.0.1:5432/medusa',
    REDIS_URL: 'redis://127.0.0.1:6379',
    SITE_ADDRESS: 'https://site.example.test',
    CMS_ADDRESS: 'https://cms.example.test',
    DASHBOARD_ADDRESS: 'https://dashboard.example.test',
    SITE_URL: 'http://127.0.0.1:3000',
    RENDER_URL: 'http://127.0.0.1:4000',
    SITE_KEY: KEY,
    SETTINGS_KEY: KEY,
    PERSON_KEY: KEY,
    JWT_SECRET: KEY,
    COOKIE_SECRET: KEY,
    MFA_ENCRYPTION_KEY: KEY,
};

const names = Object.keys(complete);
const PRETEND_MOLLIE = 'http://127.0.0.1:5000';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('readEnvironment', () => {
    it.each(Object.values(WorkerMode))('accepts the mode %s', (mode) => {
        const source = { ...complete, WORKER_MODE: mode };
        expect(readEnvironment(source)).toEqual({
            ...source,
            DASHBOARD: Dashboard.On,
        });
    });

    it.each(names)('names %s when it is missing', (name) => {
        expect(() =>
            readEnvironment({ ...complete, [name]: undefined }),
        ).toThrow(name);
    });

    it.each(names)('names %s when it is empty', (name) => {
        expect(() => readEnvironment({ ...complete, [name]: '' })).toThrow(
            name,
        );
    });

    it('names every missing setting at once', () => {
        const read = () => readEnvironment({});
        for (const name of names) {
            expect(read).toThrow(name);
        }
    });

    it.each(names)('refuses a wrong %s without showing it', (name) => {
        const read = () => readEnvironment({ ...complete, [name]: 'wrong' });
        expect(read).toThrow(name);
        expect(read).not.toThrow('"wrong"');
    });
});

describe('the mode', () => {
    it.each(Object.values(ShopMode))('may be %s', (mode) => {
        const source = { ...complete, SHOP_MODE: mode };
        expect(readEnvironment(source).SHOP_MODE).toBe(mode);
    });

    it.each(['Live', 'production'])('is refused when it is %s', (mode) => {
        expect(() => readEnvironment({ ...complete, SHOP_MODE: mode })).toThrow(
            'SHOP_MODE',
        );
    });
});

describe('the pretend Mollie', () => {
    const withMollie = { ...complete, MOLLIE_API_ENDPOINT: PRETEND_MOLLIE };

    it('is accepted in local', () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(readEnvironment(withMollie).MOLLIE_API_ENDPOINT).toBe(
            PRETEND_MOLLIE,
        );
    });

    it.each(['test', 'live', undefined])('is refused in %s', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        expect(() => readEnvironment(withMollie)).toThrow(
            'MOLLIE_API_ENDPOINT',
        );
    });

    it.each(['test', 'live', undefined])('may be empty in %s', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        expect(
            readEnvironment({ ...complete, MOLLIE_API_ENDPOINT: '' })
                .MOLLIE_API_ENDPOINT,
        ).toBeUndefined();
    });
});

describe.each(['BREVO_API_ROOT', 'GOOGLE_API_ROOT'])('%s', (name) => {
    it.each(['test', 'live', undefined])('is refused in %s', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        expect(() =>
            readEnvironment({ ...complete, [name]: 'http://127.0.0.1:5002' }),
        ).toThrow(name);
    });
});

describe('the pretend Telegram', () => {
    const withTelegram = {
        ...complete,
        TELEGRAM_API_ROOT: 'http://127.0.0.1:5001',
    };

    it('is accepted in local', () => {
        vi.stubEnv('SHOP_MODE', 'local');
        expect(readEnvironment(withTelegram)).toEqual({
            ...withTelegram,
            DASHBOARD: Dashboard.On,
        });
    });

    it.each(['test', 'live', undefined])('is refused in %s', (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        expect(() => readEnvironment(withTelegram)).toThrow(
            'TELEGRAM_API_ROOT',
        );
    });
});

describe('the folder of the kept messages', () => {
    it('may be missing, and starts at the top of the disk', () => {
        expect(readEnvironment(complete).MESSAGES_FOLDER).toBeUndefined();
        const read = (folder: string) =>
            readEnvironment({ ...complete, MESSAGES_FOLDER: folder })
                .MESSAGES_FOLDER;
        expect(read('/kept/messages')).toBe('/kept/messages');
        expect(() => read('kept/messages')).toThrow('MESSAGES_FOLDER');
    });
});
