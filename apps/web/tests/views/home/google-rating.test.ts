import { describe, expect, it } from 'vitest';

import { googleRating } from '~/views/home/google-rating';

const FULL = 37.67;
const EMPTY = 2.33;

describe('the rating at Google', () => {
    it.each([
        [4.8, '4,8 op Google', [FULL, FULL, FULL, FULL, 30.6]],
        [5, '5 op Google', [FULL, FULL, FULL, FULL, FULL]],
        [0, '0 op Google', [EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]],
    ])('fills the stars for %d', (number, label, starWidths) => {
        expect(googleRating(number, 'op Google')).toEqual({
            label,
            starWidths,
        });
    });

    it('gives nothing without a number, and no space without a text', () => {
        expect(googleRating(null, 'op Google')).toBeNull();
        expect(googleRating(4, '')?.label).toBe('4');
    });
});
