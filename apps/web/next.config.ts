import { availableParallelism, totalmem } from 'node:os';
import { fileURLToPath } from 'node:url';

import { withPayload } from '@payloadcms/next/withPayload';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots.js';

import { PHOTO_SETTINGS } from './src/content/utilities/photo-settings.ts';
import { MADE_PER_VISIT } from './src/lib/made-per-visit.ts';

const {
    NEXT_DEPLOYMENT_ID: version,
    SENTRY_AUTH_TOKEN: authToken,
    SENTRY_ORG: org,
    SENTRY_PROJECT: project,
} = process.env;

const isAotBuild = process.env.SITE_AOT === '1';
const isProduction = process.env.NODE_ENV === 'production';

const RELOADING_HEADER = 'Critical-CH';
const BYTES_PER_WORKER = 4 * 1024 ** 3;
const BYTES_OF_KEPT_PAGES = 256 * 1024 ** 2;

const withNextIntl = createNextIntlPlugin({
    experimental: {
        messages: {
            format: 'json',
            locales: 'infer',
            path: './src/lib/i18n/messages',
            precompile: true,
        },
    },
    requestConfig: './src/lib/i18n/request.ts',
});

const workspace = fileURLToPath(new URL('../../', import.meta.url));

const imageCache = fileURLToPath(
    new URL('src/server/image-cache.ts', import.meta.url),
);

const config: NextConfig = {
    ...(isAotBuild && {
        cacheHandler: imageCache,
        output: 'standalone' as const,
    }),
    ...(!isProduction && { logging: { browserToTerminal: true } }),
    cacheComponents: true,
    cacheMaxMemorySize: BYTES_OF_KEPT_PAGES,
    devIndicators: false,
    experimental: {
        ...(isAotBuild && { isrFlushToDisk: false }),
        cpus: Math.max(
            1,
            Math.min(
                availableParallelism(),
                Math.floor(totalmem() / BYTES_PER_WORKER),
            ),
        ),
        devMemoryThresholdRestart: false,
        staleTimes: { static: 30 },
        turbopackPluginRuntimeStrategy: 'childProcesses',
        turbopackRustReactCompiler: true,
    },
    htmlLimitedBots: new RegExp(
        `${HTML_LIMITED_BOT_UA_RE.source}|${MADE_PER_VISIT}`,
        'i',
    ),
    images: { ...PHOTO_SETTINGS, customCacheHandler: isAotBuild },
    headers: () =>
        Promise.resolve([
            {
                headers: [
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=()',
                    },
                ],
                source: '/:path*',
            },
            {
                headers: [{ key: 'Referrer-Policy', value: 'no-referrer' }],
                source: '/staff/:rest*',
            },
        ]),
    outputFileTracingRoot: workspace,
    partialPrefetching: true,
    poweredByHeader: false,
    reactCompiler: true,
    skipTrailingSlashRedirect: true,
    turbopack: { root: workspace },
};

function colourHintsForAdmin(whole: NextConfig): NextConfig {
    return {
        ...whole,
        headers: async () =>
            ((await whole.headers?.()) ?? []).map((rule) =>
                rule.headers.some(({ key }) => key === RELOADING_HEADER)
                    ? { ...rule, source: '/admin/:path*' }
                    : rule,
            ),
    };
}

const siteConfig = colourHintsForAdmin(withPayload(withNextIntl(config)));

export default withSentryConfig(siteConfig, {
    ...(authToken && { authToken }),
    ...(org && { org }),
    ...(project && { project }),
    buildTimeInstrumentation: false,
    release: { ...(version && { name: version }), setCommits: false },
    sourcemaps: { delete: true },
    telemetry: false,
});
