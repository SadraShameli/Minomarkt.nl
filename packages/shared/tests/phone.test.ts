import { describe, expect, it } from 'vitest';

import { cleanPhone, isPhone } from '../src/phone.ts';

describe('cleanPhone', () => {
    it.each([
        '0612345678',
        '06 12 34 56 78',
        '06-12345678',
        ' 0612345678 ',
        '+31612345678',
        '+31 6 12345678',
        '+31 (0)6 12345678',
        '0031612345678',
    ])('gives %s its one form', (input) => {
        expect(cleanPhone(input)).toBe('+31612345678');
    });

    it('keeps the country of a number from abroad', () => {
        expect(cleanPhone('+32 470 12 34 56')).toBe('+32470123456');
    });

    it('accepts a fixed line', () => {
        expect(cleanPhone('020 000 1234')).toBe('+31200001234');
    });

    it.each([
        '',
        ' '.repeat(3),
        '06',
        '061234567',
        '06123456789',
        'bel 0612345678',
        '0900 1234',
        '0800 1234',
        '09455642',
    ])('refuses "%s"', (input) => {
        expect(cleanPhone(input)).toBeNull();
        expect(isPhone(input)).toBe(false);
    });
});
