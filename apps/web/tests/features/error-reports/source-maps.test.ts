import type { NextConfig } from 'next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withSourceMaps } from '~/features/error-reports/source-maps';

const { sendAndDelete, withSentryConfig } = vi.hoisted(() => ({
    sendAndDelete: vi.fn(),
    withSentryConfig: vi.fn(),
}));

vi.mock('@sentry/nextjs/config', () => ({ withSentryConfig }));

const TOKEN = 'invented-token';
const BUILD = { distDir: '/shop/.next', projectDir: '/shop' };

const whole: NextConfig = {
    compiler: { removeConsole: false },
    experimental: { agentUpgrade: false },
    turbopack: { root: '/shop' },
};

beforeEach(() => {
    vi.resetAllMocks();
    withSentryConfig.mockReturnValue({
        compiler: { runAfterProductionCompile: sendAndDelete },
        experimental: { clientTraceMetadata: ['baggage'] },
        serverExternalPackages: ['invented'],
        turbopack: { rules: { invented: {} } },
    });
    vi.stubEnv('NEXT_DEPLOYMENT_ID', '0123abc');
    vi.stubEnv('SENTRY_AUTH_TOKEN', TOKEN);
    vi.stubEnv('SENTRY_ORG', 'invented-shop');
    vi.stubEnv('SENTRY_PROJECT', 'invented-site');
});

afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
});

describe('a build with a token', () => {
    it('takes only the maps from Sentry and leaves the rest', async () => {
        expect(await withSourceMaps(whole)).toEqual({
            compiler: {
                removeConsole: false,
                runAfterProductionCompile: sendAndDelete,
            },
            experimental: { agentUpgrade: false },
            productionBrowserSourceMaps: true,
            turbopack: { debugIds: true, root: '/shop' },
        });
    });

    it('names the version of the reports and deletes the maps', async () => {
        await withSourceMaps(whole);
        expect(withSentryConfig.mock.calls[0]?.[1]).toMatchObject({
            authToken: TOKEN,
            org: 'invented-shop',
            project: 'invented-site',
            release: { name: '0123abc' },
            sourcemaps: { delete: true },
            telemetry: false,
        });
    });

    it('never keeps the token in the settings of Next.js', async () => {
        expect(JSON.stringify(await withSourceMaps(whole))).not.toContain(
            TOKEN,
        );
    });

    it('refuses to send maps without a version', async () => {
        vi.stubEnv('NEXT_DEPLOYMENT_ID', '');
        await expect(withSourceMaps(whole)).rejects.toThrow(
            'NEXT_DEPLOYMENT_ID',
        );
    });
});

it.each(['SENTRY_AUTH_TOKEN', 'SENTRY_ORG', 'SENTRY_PROJECT'])(
    'makes no maps without %s, and says so once',
    async (name) => {
        vi.stubEnv(name, '');
        const say = vi
            .spyOn(console, 'info')
            .mockImplementation(() => undefined);
        const { compiler, ...rest } = await withSourceMaps(whole);
        expect(rest).toEqual({
            experimental: whole.experimental,
            turbopack: whole.turbopack,
        });
        expect(withSentryConfig).not.toHaveBeenCalled();
        expect(say).not.toHaveBeenCalled();
        await compiler?.runAfterProductionCompile?.(BUILD);
        expect(say).toHaveBeenCalledExactlyOnceWith(
            expect.stringContaining('No source maps'),
        );
    },
);
