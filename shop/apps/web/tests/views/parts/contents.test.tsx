import { describe, expect, it } from 'vitest';

import { passedSection } from '~/views/parts/contents';
import { readShare } from '~/views/parts/reading-line';

const FAR = 5000;

describe('the marker of the contents', () => {
    it.each([
        ['the first title at the start', [600, 1400, 2200], FAR, 0],
        ['the title that passed the line', [-900, 100, 900], FAR, 1],
        ['the last title at the end', [-1500, -700, 700], 0, 2],
        ['the first of no titles', [], FAR, 0],
    ])('stands at %s', (_, tops, left, place) => {
        expect(passedSection({ left, screen: 900, tops })).toBe(place);
    });
});

describe('the line of the reading', () => {
    it.each([
        [700, 0],
        [540, 0],
        [-400, 0.546],
        [-1200, 1],
    ])('is with the text at %i as long as %d', (top, share) => {
        expect(readShare({ height: 1990, top }, 900)).toBeCloseTo(share, 1);
    });
});
