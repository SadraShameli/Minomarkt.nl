import { describe, expect, it } from 'vitest';

import { roundToCents, toCents, toEuros, toWholeParts } from '../src/cents.ts';

describe('toCents', () => {
    it.each([
        ['12.45', 1245],
        [12.45, 1245],
        [1.1, 110],
        [0.29, 29],
        ['7', 700],
        ['7.5', 750],
        ['12.450', 1245],
        ['-5.50', -550],
        [0, 0],
    ])('reads %s', (euros, cents) => {
        expect(toCents(euros)).toBe(cents);
    });

    it.each(['12.455', 0.001, 1e-20, '', 'abc', '1,50', Number.NaN])(
        'refuses %s',
        (euros) => {
            expect(() => toCents(euros)).toThrow(RangeError);
        },
    );
});

describe('roundToCents', () => {
    it.each([
        ['0.00000000000000000001', 0],
        [1e-20, 0],
        ['12.449999999', 1245],
        ['12.445', 1245],
        ['12.4449', 1244],
        ['-12.445', -1245],
        ['1.2e1', 1200],
    ])('rounds %s', (euros, cents) => {
        expect(roundToCents(euros)).toBe(cents);
    });
});

describe('toEuros', () => {
    it.each([
        [1245, '12.45'],
        [5, '0.05'],
        [0, '0.00'],
        [-550, '-5.50'],
        [100_000, '1000.00'],
    ])('writes %i', (cents, euros) => {
        expect(toEuros(cents)).toBe(euros);
        expect(toCents(euros)).toBe(cents);
    });

    it('refuses half cents', () => {
        expect(() => toEuros(0.5)).toThrow(RangeError);
    });
});

describe('toWholeParts', () => {
    it('counts a decimal number in whole parts', () => {
        expect(toWholeParts(1.5, 1)).toBe(15);
        expect(toWholeParts(12.5, 2)).toBe(1250);
        expect(() => toWholeParts(1.25, 1)).toThrow(RangeError);
    });
});
