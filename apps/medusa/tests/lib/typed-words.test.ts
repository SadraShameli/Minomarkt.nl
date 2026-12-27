import { describe, expect, it } from 'vitest';

import { escapeLike, phoneDigitsIn } from '~/lib/typed-words';

describe('typed words', () => {
    it.each([
        ['06 12 34 56 78', '612345678'],
        ['+31 (0)6 12345678', '612345678'],
        ['0031612345678', '612345678'],
        ['5678', '5678'],
        ['567', null],
        ['Noor 5678', null],
    ])('%s holds the phone digits %s', (typed, digits) => {
        expect(phoneDigitsIn(typed)).toBe(digits);
    });

    it('look for themselves, not for a pattern', () => {
        expect(escapeLike(String.raw`10%_\korting`)).toBe(
            String.raw`10\%\_\\korting`,
        );
    });
});
