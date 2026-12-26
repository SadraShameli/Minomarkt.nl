import { describe, expect, it } from 'vitest';

import {
    splitNumber,
    splitStreet,
} from '~/features/account/addresses/street-number';

describe('a street that the browser filled in', () => {
    it.each([
        ['Voorbeeldstraat 12', 'Voorbeeldstraat', '12'],
        ['Voorbeeldstraat 12a', 'Voorbeeldstraat', '12a'],
        ['Voorbeeldstraat 12-2', 'Voorbeeldstraat', '12-2'],
        ['Plein 1940, 7 bis', 'Plein 1940', '7 bis'],
    ])('splits %s', (filled, street, number) => {
        expect(splitStreet({ number: '', street: filled })).toEqual({
            number,
            street,
        });
    });

    it('leaves a street without a number alone', () => {
        expect(
            splitStreet({ number: '', street: 'Voorbeeldstraat' }),
        ).toBeNull();
    });

    it('never replaces another number', () => {
        const street = 'Voorbeeldstraat 12';
        expect(splitStreet({ number: '14', street })).toBeNull();
        expect(splitStreet({ number: '12', street })).toEqual({
            number: '12',
            street: 'Voorbeeldstraat',
        });
    });
});

describe('a number with its addition', () => {
    it.each([
        ['12', '12', ''],
        ['12a', '12', 'a'],
        ['12 bis', '12', 'bis'],
        ['12-2', '12', '2'],
        [' 12 / 3 ', '12', '3'],
    ])('reads %s', (text, number, addition) => {
        expect(splitNumber(text)).toEqual({ addition, number });
    });

    it('finds none in letters', () => {
        expect(splitNumber('bis')).toBeNull();
    });
});
