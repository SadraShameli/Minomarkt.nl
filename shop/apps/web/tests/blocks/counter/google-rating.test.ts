import { describe, expect, it } from 'vitest';

import { googleRating } from '~/blocks/counter/google-rating';

import { blockOf } from '@minomarkt/web/tests/views/page';

const FULL = 37.67;
const EMPTY = 2.33;

function counter(...rows: { number: unknown; text: string }[]) {
    return blockOf('counter', {
        items: rows.map((row, place) => ({
            id: String(place),
            prefix: null,
            suffix: null,
            ...row,
        })),
    });
}

describe('the rating at Google', () => {
    it.each([
        [4.8, '4,8 op Google', [FULL, FULL, FULL, FULL, 30.6]],
        [5, '5 op Google', [FULL, FULL, FULL, FULL, FULL]],
        [0, '0 op Google', [EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]],
    ])('fills the stars for %d', (number, label, starWidths) => {
        const block = counter(
            { number: 12, text: 'jaar in Alkmaar' },
            { number, text: 'op Google' },
        );
        expect(googleRating(block)).toEqual({ label, starWidths });
    });

    it('gives nothing without a row about Google', () => {
        expect(googleRating(counter({ number: 12, text: 'jaar' }))).toBeNull();
        expect(googleRating(counter())).toBeNull();
    });

    it('passes over a row with text instead of a number', () => {
        const words = { number: 'vijf', text: 'bij google' };
        expect(googleRating(counter(words))).toBeNull();
        expect(
            googleRating(counter(words, { number: 4, text: 'op Google' })),
        ).toMatchObject({ label: '4 op Google' });
    });
});
