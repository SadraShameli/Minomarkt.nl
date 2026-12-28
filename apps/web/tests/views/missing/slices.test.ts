import { Locale } from '@minomarkt/shared/values/locale';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    ALL_SLICES,
    nearestSlice,
    sliceMask,
    sliceShift,
} from '~/views/missing/slices';

const AREA = { height: 200, left: 100, top: 50, width: 200 };

const t = translatorIn(Locale.Dutch, 'common.views');

describe('the slice at a point', () => {
    it.each([
        ['just right of the top', { x: 210, y: 60 }, 0],
        ['right, below the middle', { x: 290, y: 160 }, 2],
        ['just left of the bottom', { x: 190, y: 240 }, 4],
        ['just left of the top', { x: 190, y: 60 }, 7],
    ])('%s', (_, point, slice) => {
        expect(nearestSlice(ALL_SLICES, AREA, point)).toBe(slice);
    });

    it('is the nearest one that is left, also over the top', () => {
        const point = { x: 210, y: 60 };
        expect(nearestSlice([2, 7], AREA, point)).toBe(7);
        expect(nearestSlice([2, 5], AREA, point)).toBe(2);
        expect(nearestSlice([], AREA, point)).toBeNull();
    });
});

describe('a slice on the screen', () => {
    it('is cut out of the drawing', () => {
        const mask = sliceMask([0, 7]);
        expect(mask).toContain('black 0deg 45deg');
        expect(mask).toContain('transparent 45deg 90deg');
        expect(mask).toContain('black 315deg 360deg');
    });

    it('moves away from the middle', () => {
        expect(sliceShift(0, 0.1)).toBe('3.83% -9.24%');
        expect(sliceShift(4, 0.1)).toBe('-3.83% 9.24%');
    });
});

describe('the words about what is left', () => {
    it.each([
        [5, 'pizza', 'Nog 5 punten pizza'],
        [1, 'turkish', 'Nog 1 punt Turkse pizza'],
        [0, 'baklava', 'Nog 0 punten baklava'],
    ])('for %i', (count, dish, text) => {
        expect(t('slicesLeft', { count, dish })).toBe(text);
    });
});
