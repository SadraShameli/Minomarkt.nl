import { describe, expect, it } from 'vitest';

import { vatInside } from '../src/vat.ts';

describe('vatInside', () => {
    it.each([
        [550, 900, 45],
        [999, 900, 82],
        [333, 900, 27],
        [370, 2100, 64],
        [1, 900, 0],
        [11, 900, 1],
        [0, 900, 0],
        [500, 0, 0],
    ])('finds the VAT in %i cents at %i', (cents, vatRate, vat) => {
        expect(vatInside(cents, vatRate)).toBe(vat);
    });

    it('rounds exactly a half down', () => {
        expect(vatInside(1, 10_000)).toBe(0);
        expect(vatInside(3, 10_000)).toBe(1);
    });
});
