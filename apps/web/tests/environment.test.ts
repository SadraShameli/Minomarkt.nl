import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SECRET = 'invented-secret-of-this-test-only';

const settings = {
    CMS_ADDRESS: 'https://cms.example.test',
    DASHBOARD_ADDRESS: 'https://staff.example.test',
    MEDUSA_PUBLISHABLE_KEY: 'pk_invented',
    MEDUSA_URL: 'http://medusa.example.test:9000',
    PAYLOAD_DATABASE_URL: `postgres://payload:${SECRET}@example.test/payload`,
    PAYLOAD_SECRET: SECRET,
    MEDIA_FOLDER: '/photos',
    REDIS_URL: 'redis://example.test:6379',
    RENDER_URL: 'http://render.example.test:4000',
    SITE_ADDRESS: 'https://shop.example.test',
    SITE_KEY: SECRET,
    SITE_URL: 'http://127.0.0.1:3000',
} as const;

function loadEnvironment() {
    return import('~/environment');
}

beforeEach(() => {
    vi.resetModules();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('NEXT_PHASE', undefined);
    for (const [name, value] of Object.entries(settings)) {
        vi.stubEnv(name, value);
    }
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('environment', () => {
    it('reads the settings of the site', async () => {
        const { environment, isBuilding } = await loadEnvironment();
        expect(environment).toMatchObject(settings);
        expect(isBuilding()).toBe(false);
    });

    it.each(Object.keys(settings))('stops without %s', async (name) => {
        vi.stubEnv(name, undefined);
        await expect(loadEnvironment()).rejects.toThrow();
    });

    it.each(Object.keys(settings))('stops with an empty %s', async (name) => {
        vi.stubEnv(name, '');
        await expect(loadEnvironment()).rejects.toThrow();
    });

    it.each([
        ['SITE_KEY', 'short'],
        ['MEDUSA_URL', 'medusa'],
        ['PAYLOAD_DATABASE_URL', 'mysql://example.test/payload'],
        ['REDIS_URL', 'http://example.test'],
        ['SHOP_MODE', 'Live'],
    ])('refuses a wrong %s', async (name, value) => {
        vi.stubEnv(name, value);
        await expect(loadEnvironment()).rejects.toThrow();
    });

    it.each(['TURNSTILE_SECRET_KEY', 'TURNSTILE_SITE_KEY'])(
        'stops with only %s',
        async (name) => {
            vi.stubEnv(name, 'invented');
            await expect(loadEnvironment()).rejects.toThrow();
        },
    );

    it('takes both keys of the captcha', async () => {
        vi.stubEnv('TURNSTILE_SECRET_KEY', 'invented');
        vi.stubEnv('TURNSTILE_SITE_KEY', 'invented');
        await expect(loadEnvironment()).resolves.toBeDefined();
    });

    it.each(['https://shop.example.test', 'https://staff.example.test'])(
        'refuses %s as the host of the page editor',
        async (address) => {
            vi.stubEnv('CMS_ADDRESS', address);
            await expect(loadEnvironment()).rejects.toThrow();
        },
    );

    it('needs no settings while the image is built', async () => {
        for (const name of Object.keys(settings)) {
            vi.stubEnv(name, undefined);
        }
        vi.stubEnv('NEXT_PHASE', PHASE_PRODUCTION_BUILD);
        const { isBuilding } = await loadEnvironment();
        expect(isBuilding()).toBe(true);
    });
});
