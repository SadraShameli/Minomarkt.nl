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
});
