import { fileURLToPath } from 'node:url';

import { withPayload } from '@payloadcms/next/withPayload';
import { withSentryConfig } from '@sentry/nextjs/config';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';
import {
    PHASE_DEVELOPMENT_SERVER,
    PHASE_PRODUCTION_SERVER,
} from 'next/constants.js';

import { PHOTO_SETTINGS } from './src/content/utilities/photo-settings.ts';

const STARTING_PHASES: ReadonlySet<string> = new Set([
    PHASE_DEVELOPMENT_SERVER,
    PHASE_PRODUCTION_SERVER,
]);

const isProduction = process.env.NODE_ENV === 'production';

const RELOADING_HEADER = 'Critical-CH';

const withNextIntl = createNextIntlPlugin('./src/lib/i18n/request.ts');

const workspace = fileURLToPath(new URL('../../', import.meta.url));

const config: NextConfig = {
    devIndicators: false,
    experimental: { devMemoryThresholdRestart: false },
    images: PHOTO_SETTINGS,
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
    outputFileTracingRoot: workspace,
    poweredByHeader: false,
    reactCompiler: isProduction,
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

async function readConfig(phase: string): Promise<NextConfig> {
    if (STARTING_PHASES.has(phase)) {
        await import('./src/environment.ts');
    }
    return colourHintsForAdmin(withPayload(withNextIntl(config)));
}

export default withSentryConfig(readConfig, {
    authToken: process.env.SENTRY_AUTH_TOKEN,
    buildTimeInstrumentation: false,
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT,
    release: { name: process.env.NEXT_DEPLOYMENT_ID, setCommits: false },
    sourcemaps: { delete: true },
    telemetry: false,
});
