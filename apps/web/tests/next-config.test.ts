import { existsSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DSN = 'https://invented@errors.example.test/1';
const TOKEN = 'invented-token';
const GIGABYTE = 1024 ** 3;

const machine = vi.hoisted(() => ({
    availableParallelism: vi.fn(() => 4),
    totalmem: vi.fn(() => 0),
}));

vi.mock('node:os', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ...machine,
}));

async function loadConfig() {
    const { default: whole } = await import('../next.config');
    return whole;
}

beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('SITE_AOT', undefined);
    vi.stubEnv('TURBOPACK', '1');
    vi.stubEnv('SENTRY_RELEASE', '0123abc');
    vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', DSN);
    vi.stubEnv('SENTRY_AUTH_TOKEN', TOKEN);
    vi.stubEnv('SENTRY_ORG', 'invented-shop');
    vi.stubEnv('SENTRY_PROJECT', 'invented-site');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the settings of Next.js', () => {
    it('make source maps and have work that sends and deletes them', async () => {
        const whole = await loadConfig();
        expect(whole.productionBrowserSourceMaps).toBe(true);
        expect(whole.compiler?.runAfterProductionCompile).toBeTypeOf(
            'function',
        );
        expect(JSON.stringify(whole)).not.toContain(TOKEN);
    });

    it('let each page say whether the browser remembers it', async () => {
        const whole = await loadConfig();
        expect(whole.cacheComponents).toBe(true);
        expect(whole.experimental?.cachedNavigations).toBe(true);
        expect(whole.partialPrefetching).toBe(false);
    });

    it('make no source maps for the browser without a token', async () => {
        vi.stubEnv('SENTRY_AUTH_TOKEN', undefined);
        const whole = await loadConfig();
        expect(whole.productionBrowserSourceMaps).toBeUndefined();
    });

    it('know nothing of Sentry without an address for reports', async () => {
        vi.stubEnv('NEXT_PUBLIC_SENTRY_DSN', undefined);
        const whole = await loadConfig();
        expect(
            Object.entries(whole.env ?? {}).filter(([name]) =>
                name.includes('SENTRY'),
            ),
        ).toEqual([['NEXT_PUBLIC_SENTRY_DSN', '']]);
        expect(whole.compiler?.runAfterProductionCompile).toBeUndefined();
        expect(whole.productionBrowserSourceMaps).toBeUndefined();
    });

    it('say the version in a header, so files keep their names', async () => {
        const { headers } = await loadConfig();
        const versions = ((await headers?.()) ?? [])
            .flatMap((rule) => rule.headers)
            .filter(({ key }) => key === 'Server-Timing');
        expect(versions).toHaveLength(1);
        expect(versions[0]?.value).toContain('0123abc');
    });

    it('keep the folder of the workspace', async () => {
        const whole = await loadConfig();
        expect(whole.turbopack?.root).toBe(whole.outputFileTracingRoot);
    });

    it('give the browser a reader for compiled texts only', async () => {
        const { turbopack } = await loadConfig();
        const reader = turbopack?.resolveAlias?.['use-intl/format-message'];
        expect(reader).toEqual(expect.stringMatching(/\/format-only\.js$/));
        expect(typeof reader === 'string' && existsSync(reader)).toBe(true);
    });

    it('write nothing in the files of the compiled site', async () => {
        vi.stubEnv('SITE_AOT', '1');
        const whole = await loadConfig();
        expect(whole.output).toBe('standalone');
        expect(whole.experimental?.isrFlushToDisk).toBe(false);
        expect(whole.images?.customCacheHandler).toBe(true);
        expect(existsSync(whole.cacheHandler ?? '')).toBe(true);
    });

    it('keep the menu of every language in memory', async () => {
        const { cacheMaxMemorySize = 0 } = await loadConfig();
        expect(cacheMaxMemorySize).toBeGreaterThan(100 * 1024 ** 2);
    });

    it('keep whole pages, and load a page ahead whole', async () => {
        const whole = await loadConfig();
        expect(whole.cacheComponents).toBe(true);
    });

    it('show nobody a kept page of more than an hour old', async () => {
        const whole = await loadConfig();
        expect(whole.expireTime).toBe(3600);
    });

    it.each([
        ['Mozilla/5.0 (example) MinoPerVisit', true],
        ['Bingbot/2.0', true],
        ['Mozilla/5.0 (example)', false],
        ['Googlebot/2.1', false],
    ])('finish the start of a page first for %s: %s', async (name, isFirst) => {
        const { htmlLimitedBots } = await loadConfig();
        expect(htmlLimitedBots?.test(name)).toBe(isFirst);
    });

    it('leave the caches to Next.js in the development server', async () => {
        const whole = await loadConfig();
        expect(whole.output).toBeUndefined();
        expect(whole.cacheHandler).toBeUndefined();
        expect(whole.images?.customCacheHandler).toBe(false);
    });

    it.each([undefined, '1'])(
        'keep a page that was loaded ahead for half a minute',
        async (isAotBuild) => {
            vi.stubEnv('SITE_AOT', isAotBuild);
            const whole = await loadConfig();
            expect(whole.experimental?.staleTimes?.static).toBe(30);
        },
    );

    it.each(['development', 'production'])(
        'use the React Compiler in %s, without Babel',
        async (place) => {
            vi.stubEnv('NODE_ENV', place);
            const whole = await loadConfig();
            expect(whole.reactCompiler).toBe(true);
            expect(whole.experimental?.turbopackRustReactCompiler).toBe(true);
        },
    );

    it('build in processes of their own, whatever Sentry prefers', async () => {
        vi.stubEnv('NODE_ENV', 'production');
        const warn = vi.spyOn(console, 'warn');
        const whole = await loadConfig();
        expect(whole.experimental?.turbopackPluginRuntimeStrategy).toBe(
            'childProcesses',
        );
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    it.each([
        { cores: 16, gigabytes: 32, workers: 8 },
        { cores: 4, gigabytes: 64, workers: 4 },
        { cores: 4, gigabytes: 2, workers: 1 },
    ])(
        'build with $workers workers on $cores cores and $gigabytes GB',
        async ({ cores, gigabytes, workers }) => {
            machine.availableParallelism.mockReturnValue(cores);
            machine.totalmem.mockReturnValue(gigabytes * GIGABYTE);
            const whole = await loadConfig();
            expect(whole.experimental?.cpus).toBe(workers);
        },
    );

    it('ask Chrome to load only the content admin again', async () => {
        const { headers } = await loadConfig();
        const rules = (await headers?.()) ?? [];
        const reloading = rules.filter((rule) =>
            rule.headers.some(({ key }) => key === 'Critical-CH'),
        );
        expect(reloading.map(({ source }) => source)).toEqual([
            '/admin/:path*',
        ]);
        expect(rules.some(({ source }) => source === '/:path*')).toBe(true);
    });

    it('ask for no camera, microphone or place, and never touch paying', async () => {
        const { headers } = await loadConfig();
        const everywhere = ((await headers?.()) ?? [])
            .filter(({ source }) => source === '/:path*')
            .flatMap((rule) => rule.headers);
        expect(everywhere).toContainEqual({
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=()',
        });
        expect(everywhere).toContainEqual({
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
        });
    });

    it('keep the private answers silent, after the rule for all pages', async () => {
        const { headers } = await loadConfig();
        const policies = ((await headers?.()) ?? []).flatMap((rule) =>
            rule.headers
                .filter(({ key }) => key === 'Referrer-Policy')
                .map(({ value }) => [rule.source, value]),
        );
        expect(policies).toEqual([
            ['/:path*', 'strict-origin-when-cross-origin'],
            ['/staff/:rest*', 'no-referrer'],
        ]);
    });
});
