import { describe, expect, it } from 'vitest';

import { AmountLook, amountText, keptTogether } from '../src/amounts.ts';
import { Locale } from '../src/values/locale.ts';

describe('amounts as the shop writes them', () => {
    it.each([
        [0, '€0,00'],
        [5, '€0,05'],
        [1600, '€16,00'],
        [123_456, '€1.234,56'],
        [-1150, '-€11,50'],
        [-0, '€0,00'],
    ])('writes %i cents', (cents, text) => {
        expect(amountText(cents)).toBe(text);
    });

    it.each([
        [100, '€1'],
        [150, '€1,50'],
    ])('leaves out the zeros of a short amount of %i cents', (cents, text) => {
        expect(amountText(cents, { look: AmountLook.Short })).toBe(text);
    });

    it.each([
        [5, '€0,05'],
        [0.25, '€0,0025'],
    ])('keeps every decimal of an exact amount of %d cents', (cents, text) => {
        expect(amountText(cents, { look: AmountLook.Exact })).toBe(text);
    });

    it('writes another currency in the same way', () => {
        expect(amountText(2000, { currency: 'GBP' })).toBe('£20,00');
    });

    it.each([
        [Locale.English, '€16.00'],
        [Locale.Turkish, '€16,00'],
        [Locale.Polish, '€16,00'],
        [Locale.German, '€16,00'],
        [Locale.Ukrainian, '€16,00'],
    ])('keeps the sign in front in %s', (locale, text) => {
        expect(amountText(1600, { locale })).toBe(text);
    });

    it('keeps an amount together between Arabic words', () => {
        expect(amountText(-1150, { locale: Locale.Arabic })).toBe(
            '\u2066-€11,50\u2069',
        );
    });

    it('keeps a phone number together, and leaves nothing as nothing', () => {
        expect(keptTogether('+31200000000', Locale.Persian)).toBe(
            '\u2066+31200000000\u2069',
        );
        expect(keptTogether('', Locale.Persian)).toBe('');
        expect(keptTogether('+31200000000', Locale.Dutch)).toBe(
            '+31200000000',
        );
    });
});
