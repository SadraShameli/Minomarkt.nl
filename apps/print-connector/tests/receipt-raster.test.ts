import { describe, expect, it } from 'vitest';

import { toRaster } from '~/receipt-raster';

import { inventPicture } from './samples';

const SIDE = 64;
const DOTS_START = 8;
const DOTS_END = DOTS_START + (SIDE * SIDE) / 8;

function shareOfDots(grey: number): number {
    const picture = inventPicture(SIDE, SIDE, () => grey);
    const dots = [...toRaster(picture).subarray(DOTS_START, DOTS_END)]
        .map((byte) => byte.toString(2).replaceAll('0', '').length)
        .reduce((total, black) => total + black, 0);
    return dots / (SIDE * SIDE);
}

describe('a picture for a receipt printer', () => {
    it('keeps white white and black black', () => {
        expect(shareOfDots(255)).toBe(0);
        expect(shareOfDots(0)).toBe(1);
    });

    it('keeps a light colour as loose dots', () => {
        expect(shareOfDots(191)).toBeGreaterThan(0.1);
        expect(shareOfDots(191)).toBeLessThan(0.5);
    });

    it('is refused when it is longer than the browser can draw', () => {
        const picture = inventPicture(1, 8193, () => 255);
        expect(() => toRaster(picture)).toThrow('te lang');
    });
});
