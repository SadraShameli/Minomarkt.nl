import { fileURLToPath } from 'node:url';

import { withPayload } from '@payloadcms/next/withPayload';
import type { NextConfig } from 'next';
import {
    PHASE_DEVELOPMENT_SERVER,
    PHASE_PRODUCTION_BUILD,
    PHASE_PRODUCTION_SERVER,
} from 'next/constants.js';

import { PHOTO_SETTINGS } from './src/content/utilities/photo-settings.ts';
import { OLD_ACCOUNT_ADDRESSES } from './src/features/addresses/old-account-addresses.ts';
import { withSourceMaps } from './src/features/error-reports/source-maps.ts';

const STARTING_PHASES: ReadonlySet<string> = new Set([
    PHASE_DEVELOPMENT_SERVER,
    PHASE_PRODUCTION_SERVER,
]);

const isProduction = process.env.NODE_ENV === 'production';

const RELOADING_HEADER = 'Critical-CH';

const workspace = fileURLToPath(new URL('../../', import.meta.url));

const config: NextConfig = {
    agentRules: false,
    devIndicators: false,
    experimental: { agentUpgrade: false },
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
                source: '/:path(bestelling-ontvangen|staff)/:rest*',
            },
        ]),
    outputFileTracingRoot: workspace,
    poweredByHeader: false,
    reactCompiler: true,
    redirects: () => Promise.resolve(OLD_ACCOUNT_ADDRESSES),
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

export default async function readConfig(phase: string): Promise<NextConfig> {
    if (STARTING_PHASES.has(phase)) {
        await import('./src/environment.ts');
    }
    const whole = colourHintsForAdmin(withPayload(config));
    return phase === PHASE_PRODUCTION_BUILD ? withSourceMaps(whole) : whole;
}
