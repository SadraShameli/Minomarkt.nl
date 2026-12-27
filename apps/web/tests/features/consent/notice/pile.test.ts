import { describe, expect, it } from 'vitest';

import { openingOf, springAt } from '~/features/consent/notice/pile';

describe('the cards behind the notice', () => {
    it('swing a little past their place and come to rest', () => {
        expect(springAt(0)).toBeCloseTo(0);
        expect(springAt(0.4)).toBeGreaterThan(1.1);
        expect(springAt(1.6)).toBeCloseTo(1, 2);
    });

    it('open one after the other', () => {
        expect(openingOf(0).transitionDelay).toBe('170ms');
        expect(openingOf(2).transitionDelay).toBe('280ms');
        expect(openingOf(0).transitionTimingFunction).toMatch(
            /^linear\(0\.000, .+, 1\.000\)$/,
        );
    });
});
