import { describe, expect, it } from 'vitest';

import { longestWord } from '~/lib/longest-word';

describe('longestWord', () => {
    it('counts narrow letters less and wide letters more', () => {
        expect(longestWord('kaas')).toBe(4);
        expect(longestWord('lil')).toBe(1.5);
        expect(longestWord('mama')).toBe(5.5);
    });

    it('takes the longest word, also around a hyphen', () => {
        expect(longestWord('Pizza kaas-saus')).toBe(4.5);
    });

    it('leaves out soft hyphens and is never zero', () => {
        expect(longestWord('kaas\u00ADsaus')).toBe(8);
        expect(longestWord('')).toBe(1);
    });
});
