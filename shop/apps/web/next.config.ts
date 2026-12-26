import { fileURLToPath } from 'node:url';

import { withPayload } from '@payloadcms/next/withPayload';
import type { NextConfig } from 'next';
import {
    PHASE_DEVELOPMENT_SERVER,
    PHASE_PRODUCTION_SERVER,
} from 'next/constants.js';

import { PHOTO_SETTINGS } from './src/content/photo-settings.ts';

const STARTING_PHASES: readonly string[] = [
    PHASE_DEVELOPMENT_SERVER,
    PHASE_PRODUCTION_SERVER,
];

const workspace = fileURLToPath(new URL('../../', import.meta.url));

const config: NextConfig = {
    agentRules: false,
    devIndicators: false,
    experimental: { agentUpgrade: false },
    images: PHOTO_SETTINGS,
    headers: () =>
        Promise.resolve([
            {
                headers: [
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
                ],
                source: '/:path*',
            },
        ]),
    outputFileTracingRoot: workspace,
    poweredByHeader: false,
    reactCompiler: true,
    skipTrailingSlashRedirect: true,
    turbopack: { root: workspace },
};

export default async function readConfig(phase: string): Promise<NextConfig> {
    if (STARTING_PHASES.includes(phase)) {
        await import('./src/environment.ts');
    }
    return withPayload(config);
}
