import { describe, expect, it } from 'vitest';

import { sizesFor } from '~/components/photo/sizes';

const SIZES = '(max-width: 50em) clamp(83px, 24.1vw, 114px), min(20vw, 243px)';

describe('sizesFor', () => {
    it('lets the browser measure a photo that loads later', () => {
        expect(sizesFor({ isLazy: true, sizes: SIZES })).toBe(`auto, ${SIZES}`);
    });

    it('gives the widths as they are for the first photo', () => {
        expect(sizesFor({ isLazy: false, sizes: SIZES })).toBe(SIZES);
    });

    it('asks a larger copy when the box cuts off the sides', () => {
        expect(
            sizesFor({
                boxShape: 1,
                isLazy: true,
                photoShape: 1.5,
                sizes: SIZES,
            }),
        ).toBe(
            '(max-width: 50em) calc(1.5 * (clamp(83px, 24.1vw, 114px))), calc(1.5 * (min(20vw, 243px)))',
        );
    });

    it('splits a width with functions in functions in the right place', () => {
        expect(
            sizesFor({
                boxShape: 1,
                isLazy: false,
                photoShape: 4 / 3,
                sizes: 'max(1px, min(2px, 3px))',
            }),
        ).toBe('calc(1.333 * (max(1px, min(2px, 3px))))');
    });

    it.each([
        ['the same shape', 1.01],
        ['a photo that is higher than the box', 0.6],
        ['a photo without known size', undefined],
    ])('changes nothing for %s', (_, photoShape) => {
        expect(
            sizesFor({ boxShape: 1, isLazy: false, photoShape, sizes: SIZES }),
        ).toBe(SIZES);
    });
});
