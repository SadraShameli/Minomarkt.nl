import {
    PHASE_PRODUCTION_BUILD,
    PHASE_PRODUCTION_SERVER,
} from 'next/constants.js';
import { describe, expect, it, vi } from 'vitest';

import readConfig from '../next.config';

vi.mock('~/environment', () => ({}));

describe('the settings of Next.js', () => {
    it.each([
        [PHASE_PRODUCTION_BUILD, true],
        [PHASE_PRODUCTION_SERVER, false],
    ])('%s has work for after the build: %s', async (phase, hasWork) => {
        const { compiler } = await readConfig(phase);
        expect(compiler?.runAfterProductionCompile !== undefined).toBe(hasWork);
    });

    it('ask Chrome to load only the content admin again', async () => {
        const { headers } = await readConfig('another-phase');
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
        const { headers } = await readConfig('another-phase');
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
        const { headers } = await readConfig('another-phase');
        const policies = ((await headers?.()) ?? []).flatMap((rule) =>
            rule.headers
                .filter(({ key }) => key === 'Referrer-Policy')
                .map(({ value }) => [rule.source, value]),
        );
        expect(policies).toEqual([
            ['/:path*', 'strict-origin-when-cross-origin'],
            [
                '/:path(bestelling-ontvangen|staff)/:rest*',
                'no-referrer',
            ],
        ]);
    });
});
