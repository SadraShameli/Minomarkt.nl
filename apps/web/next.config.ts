import { fileURLToPath } from 'node:url';

import { withPayload } from '@payloadcms/next/withPayload';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import { HTML_LIMITED_BOT_UA_RE } from 'next/dist/shared/lib/router/utils/html-bots.js';

import { PHOTO_SETTINGS } from './src/content/utilities/photo-settings.ts';
import { developmentHosts } from './src/development-hosts.ts';
import { LONGEST_KEPT_MS } from './src/lib/longest-kept.ts';
import { MADE_PER_VISIT } from './src/lib/made-per-visit.ts';

const {
    NEXT_PUBLIC_SENTRY_DSN: reportsTo = '',
    SITE_ADDRESS: siteAddress = 'http://localhost',
} = process.env;

const isAotBuild = process.env.SITE_AOT === '1';
const isProduction = process.env.NODE_ENV === 'production';

const RELOADING_HEADER = 'Critical-CH';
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
    ...(!isProduction && {
        allowedDevOrigins: [
            new URL(siteAddress).hostname,
            ...developmentHosts(),
        ],
        logging: { browserToTerminal: true },
    }),
    cacheComponents: true,
    cacheMaxMemorySize: BYTES_OF_KEPT_PAGES,
    devIndicators: false,
    env: { NEXT_PUBLIC_SENTRY_DSN: reportsTo },
    experimental: {
        ...(isAotBuild && {
            isrFlushToDisk: false,
            serverMinification: false,
        }),
        cachedNavigations: true,
        devMemoryThresholdRestart: false,
        instantInsights: { validationLevel: 'manual-warning' },
        staleTimes: { static: 30 },
        turbopackRustReactCompiler: true,
    },
    generateEtags: false,
    expireTime: LONGEST_KEPT_MS / 1000,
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
    partialPrefetching: false,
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

function loadersInOwnProcesses(whole: NextConfig): NextConfig {
    return {
        ...whole,
        experimental: {
            ...whole.experimental,
            turbopackPluginRuntimeStrategy: 'childProcesses',
        },
    };
}

const siteConfig = colourHintsForAdmin(withPayload(withNextIntl(config)));

export default loadersInOwnProcesses(
    reportsTo === ''
        ? siteConfig
        : withSentryConfig(siteConfig, {
              buildTimeInstrumentation: false,
              release: { inject: false, setCommits: false },
              sourcemaps: { delete: true },
              telemetry: false,
          }),
);
