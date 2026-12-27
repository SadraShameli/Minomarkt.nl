import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const SECRET = 'invented-secret-of-this-test-only';
const ADDRESS = 'https://shop.example.test';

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

const reports = vi.hoisted(() => ({ startReports: vi.fn() }));
const photos = vi.hoisted(() => ({ checkPhotoLibrary: vi.fn() }));

vi.mock('@minomarkt/observability/sentry', () => reports);
vi.mock('~/features/error-reports/photo-library', () => photos);

async function start(): Promise<void> {
    const { register } = await import('~/instrumentation');
    await register();
}

beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.stubEnv('NEXT_PHASE', undefined);
    vi.stubEnv('NEXT_RUNTIME', 'nodejs');
    for (const [name, value] of Object.entries(settings)) {
        vi.stubEnv(name, value);
    }
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

it('starts the reports when every setting is there', async () => {
    await start();
    expect(reports.startReports).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ program: 'web' }),
    );
});

it('checks the library for photos once reports have started', async () => {
    await start();
    expect(photos.checkPhotoLibrary).toHaveBeenCalledAfter(
        reports.startReports,
    );
});

it('stops the program when a setting is missing', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('stopped');
    });
    await expect(start()).rejects.toThrow('stopped');
    expect(exit).toHaveBeenCalledExactlyOnceWith(1);
    expect(reports.startReports).not.toHaveBeenCalled();
});

it('needs no settings while the site is built', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    vi.stubEnv('NEXT_PHASE', PHASE_PRODUCTION_BUILD);
    await expect(start()).resolves.toBeUndefined();
});
