import { describe, expect, it } from 'vitest';

import readConfig from '../next.config';

describe('the settings of Next.js', () => {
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
