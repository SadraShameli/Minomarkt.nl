import { Locale } from '@minomarkt/shared/values/locale';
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
        expect(googleRating(number, 'op Google', Locale.Dutch)).toEqual({
            label,
            starWidths,
        });
    });

    it('writes the number as the language does', () => {
        expect(googleRating(4.8, 'on Google', Locale.English)?.label).toBe(
            '4.8 on Google',
        );
    });

    it('gives nothing without a number, and no space without a text', () => {
        expect(googleRating(null, 'op Google', Locale.Dutch)).toBeNull();
        expect(googleRating(4, '', Locale.Dutch)?.label).toBe('4');
    });
});
