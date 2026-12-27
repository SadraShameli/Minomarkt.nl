import {
    PHASE_PRODUCTION_BUILD,
    PHASE_PRODUCTION_SERVER,
} from 'next/constants.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('~/environment', () => ({}));

const TOKEN = 'invented-token';

async function loadConfig(phase: string) {
    const { default: readConfig } = await import('../next.config');
    return readConfig(phase);
}

beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('TURBOPACK', '1');
    vi.stubEnv('NEXT_DEPLOYMENT_ID', '0123abc');
    vi.stubEnv('SENTRY_AUTH_TOKEN', TOKEN);
    vi.stubEnv('SENTRY_ORG', 'invented-shop');
    vi.stubEnv('SENTRY_PROJECT', 'invented-site');
});

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the settings of Next.js', () => {
    it('make source maps and have work that sends and deletes them', async () => {
        const whole = await loadConfig(PHASE_PRODUCTION_BUILD);
        expect(whole.productionBrowserSourceMaps).toBe(true);
        expect(whole.compiler?.runAfterProductionCompile).toBeTypeOf(
            'function',
        );
        expect(JSON.stringify(whole)).not.toContain(TOKEN);
    });

    it('make no source maps for the browser without a token', async () => {
        vi.stubEnv('SENTRY_AUTH_TOKEN', undefined);
        const whole = await loadConfig(PHASE_PRODUCTION_BUILD);
        expect(whole.productionBrowserSourceMaps).toBeUndefined();
    });

    it('keep the folder of the workspace', async () => {
        const whole = await loadConfig(PHASE_PRODUCTION_SERVER);
        expect(whole.turbopack?.root).toBe(whole.outputFileTracingRoot);
    });

    it('ask Chrome to load only the content admin again', async () => {
        const { headers } = await loadConfig('another-phase');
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
        const { headers } = await loadConfig('another-phase');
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
        const { headers } = await loadConfig('another-phase');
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
