import { ShopMode } from '@minomarkt/shared/mode';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const SECRET = 'invented-secret-of-this-test-only';
const ADDRESS = 'https://shop.example.test';
const DSN = 'https://invented@errors.example.test/1';

const settings = {
    ALTCHA_SECRET: SECRET,
    DASHBOARD_ADDRESS: ADDRESS,
    MEDUSA_PUBLISHABLE_KEY: 'pk_invented',
    MEDUSA_URL: ADDRESS,
    PAYLOAD_DATABASE_URL: 'postgres://example.test/payload',
    PAYLOAD_SECRET: SECRET,
    MEDIA_FOLDER: '/media',
    REDIS_URL: 'redis://example.test:6379',
    RENDER_URL: ADDRESS,
    SITE_ADDRESS: ADDRESS,
    SITE_KEY: SECRET,
    SITE_URL: ADDRESS,
} as const;

const { cleanLogs, reports } = vi.hoisted(() => ({
    cleanLogs: vi.fn(),
    reports: { reportRequestError: vi.fn(), startServerReports: vi.fn() },
}));
const photos = vi.hoisted(() => ({ checkPhotoLibrary: vi.fn() }));
const random = vi.hoisted(() => ({ takeRandomOutsidePages: vi.fn() }));

vi.mock('@minomarkt/observability/logs', () => ({ cleanLogs }));
vi.mock('@minomarkt/observability/server-sentry', () => reports);
vi.mock('~/features/error-reports/photo-library', () => photos);
vi.mock('~/server/random-outside-pages', () => random);

async function start(): Promise<void> {
    const { register } = await import('~/instrumentation');
    await register();
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('NEXT_PHASE', undefined);
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    vi.stubEnv('SHOP_MODE', ShopMode.Live);
    for (const [name, value] of Object.entries(settings)) {
        vi.stubEnv(name, value);
    }
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

async function breaks(): Promise<void> {
    const { onRequestError } = await import('~/instrumentation');
    await onRequestError(
        new Error('gone'),
        { headers: {}, method: 'GET', path: '/menu' },
        {
            renderSource: 'react-server-components',
            revalidateReason: undefined,
            routePath: '/[locale]/menu',
            routerKind: 'App Router',
            routeType: 'render',
        },
    );
}

it('cleans the log, then starts the reports and passes on what breaks', async () => {
    await start();
    await breaks();
    expect(reports.startServerReports).toHaveBeenCalledExactlyOnceWith(DSN);
    expect(cleanLogs).toHaveBeenCalledBefore(reports.startServerReports);
    expect(reports.reportRequestError).toHaveBeenCalledOnce();
});

it.each([
    ['nodejs', ''],
    ['edge', DSN],
])('reports nothing on %s with the address %j', async (runtime, dsn) => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', dsn);
    vi.stubEnv('NEXT_RUNTIME', runtime);
    await start();
    await breaks();
    expect(reports.startServerReports).not.toHaveBeenCalled();
    expect(reports.reportRequestError).not.toHaveBeenCalled();
});

it.each([ShopMode.Local, ShopMode.Test])(
    'only cleans the log in the mode %s',
    async (mode) => {
        vi.stubEnv('SHOP_MODE', mode);
        await start();
        expect(cleanLogs).toHaveBeenCalledOnce();
        expect(reports.startServerReports).not.toHaveBeenCalled();
    },
);

it('takes random numbers outside of the pages before anything else', async () => {
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    await start();
    expect(random.takeRandomOutsidePages).toHaveBeenCalledOnce();
    expect(random.takeRandomOutsidePages).toHaveBeenCalledBefore(cleanLogs);
});

it('checks the library for photos once reports have started', async () => {
    await start();
    expect(photos.checkPhotoLibrary).toHaveBeenCalledAfter(
        reports.startServerReports,
    );
});

it('stops the program when a setting is missing', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('stopped');
    });
    await expect(start()).rejects.toThrow('stopped');
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(reports.startServerReports).not.toHaveBeenCalled();
});

it('needs no settings while the site is built', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    vi.stubEnv('NEXT_PHASE', PHASE_PRODUCTION_BUILD);
    await expect(start()).resolves.toBeUndefined();
    expect(random.takeRandomOutsidePages).toHaveBeenCalledOnce();
    expect(cleanLogs).not.toHaveBeenCalled();
});
