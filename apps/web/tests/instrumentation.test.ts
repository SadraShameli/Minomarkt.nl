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
    PHOTOS_FOLDER: '/photos',
    REDIS_URL: 'redis://example.test:6379',
    RENDER_URL: ADDRESS,
    SITE_ADDRESS: ADDRESS,
    SITE_KEY: SECRET,
    SITE_URL: ADDRESS,
} as const;

const reports = vi.hoisted(() => ({ startReports: vi.fn() }));

vi.mock('@minomarkt/observability/sentry', () => reports);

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

it('does not start with a missing setting', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    await expect(start()).rejects.toThrow();
    expect(reports.startReports).not.toHaveBeenCalled();
});

it('needs no settings while the site is built', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    vi.stubEnv('NEXT_PHASE', PHASE_PRODUCTION_BUILD);
    await expect(start()).resolves.toBeUndefined();
});
