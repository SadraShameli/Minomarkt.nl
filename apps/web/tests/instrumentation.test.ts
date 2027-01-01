import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { ShopMode } from '@minomarkt/shared/mode';
import { WEB_FOLDER } from '@minomarkt/web/tests/folders';
import { PHASE_PRODUCTION_BUILD } from 'next/constants.js';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { z } from 'zod';

const SECRET = 'invented-secret-of-this-test-only';
const ADDRESS = 'https://shop.example.test';
const DSN = 'https://invented@errors.example.test/1';

const settings = {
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
const outside = vi.hoisted(() => ({ letSentryAskOutsidePages: vi.fn() }));
const telemetry = vi.hoisted(() => ({ startTelemetry: vi.fn() }));
const stopping = vi.hoisted(() => ({
    endWithoutWaiting: vi.fn<(endsWithinMs: number) => void>(),
    stopAtOnce: vi.fn<() => never>(),
}));

vi.mock('@minomarkt/observability/logs', () => ({ cleanLogs }));
vi.mock('@minomarkt/observability/server-sentry', () => reports);
vi.mock('~/features/error-reports/photo-library', () => photos);
vi.mock('~/server/outside-page', () => outside);
vi.mock('~/server/telemetry', () => telemetry);
vi.mock('~/server/stopping', () => stopping);

const COMPOSE_FILE = path.join(
    WEB_FOLDER,
    '../../docker/docker-compose.production.yml',
);
const SECOND_MS = 1000;

const Compose = z.object({
    services: z.object({
        web: z.object({
            stop_grace_period: z
                .string()
                .regex(/^\d+s$/)
                .transform((time) => Number(time.slice(0, -1)) * SECOND_MS),
        }),
    }),
});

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

it('measures only where it has an address to tell it to', async () => {
    await start();
    expect(telemetry.startTelemetry).not.toHaveBeenCalled();
    vi.stubEnv('TELEMETRY_URL', 'http://telemetry.example.test:4318');
    await start();
    expect(telemetry.startTelemetry).toHaveBeenCalledOnce();
});

it('checks the library for photos once reports have started', async () => {
    await start();
    expect(photos.checkPhotoLibrary).toHaveBeenCalledAfter(
        reports.startServerReports,
    );
});

it('stops the program when a setting is missing', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    stopping.stopAtOnce.mockImplementation(() => {
        throw new Error('stopped');
    });
    await expect(start()).rejects.toThrow('stopped');
    expect(stopping.stopAtOnce).toHaveBeenCalledOnce();
    expect(reports.startServerReports).not.toHaveBeenCalled();
});

it('needs no settings while the site is built', async () => {
    vi.stubEnv('SITE_KEY', undefined);
    vi.stubEnv('NEXT_PHASE', PHASE_PRODUCTION_BUILD);
    await expect(start()).resolves.toBeUndefined();
    expect(outside.letSentryAskOutsidePages).toHaveBeenCalledOnce();
});

it('lets pages be kept before Sentry starts, and also without Sentry', async () => {
    await start();
    expect(outside.letSentryAskOutsidePages).toHaveBeenCalledBefore(
        reports.startServerReports,
    );
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', '');
    await start();
    expect(outside.letSentryAskOutsidePages).toHaveBeenCalledOnce();
});

it('stops after the longest order and before Docker ends it by force', async () => {
    await start();
    const { LONGEST_WAIT_FOR_ORDER_MS } = await import('~/server/shop');
    const { services } = Compose.parse(
        Bun.YAML.parse(await readFile(COMPOSE_FILE, 'utf8')),
    );
    const [endsWithinMs] = stopping.endWithoutWaiting.mock.calls[0] ?? [];
    expect(endsWithinMs).toBeGreaterThan(LONGEST_WAIT_FOR_ORDER_MS);
    expect(endsWithinMs).toBeLessThan(services.web.stop_grace_period);
    expect(stopping.endWithoutWaiting).toHaveBeenCalledOnce();
    expect(stopping.endWithoutWaiting).toHaveBeenCalledBefore(cleanLogs);
});
