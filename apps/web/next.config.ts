import { availableParallelism, totalmem } from 'node:os';
import { fileURLToPath } from 'node:url';

import { withPayload } from '@payloadcms/next/withPayload';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots.js';

import { PHOTO_SETTINGS } from './src/content/utilities/photo-settings.ts';
import { LONGEST_KEPT_MS } from './src/lib/longest-kept.ts';
import { MADE_PER_VISIT } from './src/lib/made-per-visit.ts';

const isAotBuild = process.env.SITE_AOT === '1';
const isProduction = process.env.NODE_ENV === 'production';

const RELOADING_HEADER = 'Critical-CH';
const BYTES_PER_WORKER = 4 * 1024 ** 3;
const BYTES_OF_KEPT_PAGES = 256 * 1024 ** 2;

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const workspace = fileURLToPath(new URL('../../', import.meta.url));

const imageCache = fileURLToPath(
    new URL('src/server/image-cache.ts', import.meta.url),
);

const config: NextConfig = {
    cacheComponents: true,
    cacheHandler: isAotBuild ? imageCache : undefined,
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
    expireTime: LONGEST_KEPT_MS / 1000,
    htmlLimitedBots: new RegExp(
        `${HTML_LIMITED_BOT_UA_RE.source}|${MADE_PER_VISIT}`,
        'i',
    ),
    images: { ...PHOTO_SETTINGS, customCacheHandler: isAotBuild },
    logging: isProduction ? undefined : { browserToTerminal: true },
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
    output: isAotBuild ? 'standalone' : undefined,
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
    authToken: process.env.SENTRY_AUTH_TOKEN,
    buildTimeInstrumentation: false,
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    release: { name: process.env.NEXT_DEPLOYMENT_ID, setCommits: false },
    sourcemaps: { delete: true },
    telemetry: false,
});
