import { fileURLToPath } from 'node:url';

import { withPayload } from '@payloadcms/next/withPayload';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

import { PHOTO_SETTINGS } from './src/content/utilities/photo-settings.ts';

const isAotBuild = process.env.SITE_AOT === '1';
const isProduction = process.env.NODE_ENV === 'production';

const RELOADING_HEADER = 'Critical-CH';

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const workspace = fileURLToPath(new URL('../../', import.meta.url));

const imageCache = fileURLToPath(
    new URL('src/server/image-cache.ts', import.meta.url),
);

const config: NextConfig = {
    cacheHandler: isAotBuild ? imageCache : undefined,
    devIndicators: false,
    experimental: {
        ...(isAotBuild
            ? { isrFlushToDisk: false }
            : { devMemoryThresholdRestart: false }),
        staleTimes: { static: 60 },
    },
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
    poweredByHeader: false,
    reactCompiler: isProduction,
    rewrites: () =>
        Promise.resolve([
            {
                destination: '/menu-scherm/nl/:design',
                source: '/menu-scherm/:design',
            },
        ]),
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
