import { describe, expect, it } from 'vitest';

import {
    divideAmount,
    Rounding,
    shareOf,
    sum,
    vatInside,
} from '../src/divide.ts';
import { makeRandom, times } from './random.ts';

describe('shareOf', () => {
    it.each([
        [Rounding.Down, 2],
        [Rounding.HalfDown, 2],
        [Rounding.HalfUp, 3],
        [Rounding.Up, 3],
    ])('rounds exactly a half %s', (rounding, expected) => {
        expect(shareOf(5, 1, 2, rounding)).toBe(expected);
        expect(shareOf(-5, 1, 2, rounding)).toBe(-expected);
    });

    it('refuses to divide by nothing, and broken cents', () => {
        expect(() => shareOf(5, 1, 0, Rounding.Down)).toThrow(RangeError);
        expect(() => shareOf(0.5, 1, 2, Rounding.Down)).toThrow(RangeError);
    });
});

describe('divideAmount', () => {
    it('gives the missing cents to the largest rests', () => {
        expect(divideAmount(100, [1, 1, 1])).toEqual([34, 33, 33]);
        expect(divideAmount(263, [1245, 795, 590])).toEqual([125, 79, 59]);
        expect(divideAmount(132, [1245, 795, 590])).toEqual([62, 40, 30]);
    });

    it('gives nothing to a weight of zero', () => {
        expect(divideAmount(5, [0, 3, 0, 3])).toEqual([0, 3, 0, 2]);
    });

    it('divides evenly when every weight is zero', () => {
        expect(divideAmount(5, [0, 0])).toEqual([3, 2]);
        expect(divideAmount(0, [0, 0])).toEqual([0, 0]);
        expect(divideAmount(0, [])).toEqual([]);
    });

    it('refuses an amount without anything to divide it over', () => {
        expect(() => divideAmount(1, [])).toThrow(RangeError);
        expect(() => divideAmount(1, [2, -1])).toThrow(RangeError);
    });

    it('mirrors a negative amount', () => {
        expect(divideAmount(-100, [1, 1, 1])).toEqual([-34, -33, -33]);
    });

    it('always gives back exactly the amount', () => {
        const random = makeRandom(14);
        for (const _ of times(2000, () => null)) {
            const amount = random(-20_000, 20_000);
            const weights = times(random(1, 9), () =>
                random(0, 3) === 0 ? 0 : random(0, 9999),
            );
            expect(sum(divideAmount(amount, weights))).toBe(amount);
        }
    });
});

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
