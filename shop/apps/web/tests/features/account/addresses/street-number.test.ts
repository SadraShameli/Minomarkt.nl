import { describe, expect, it } from 'vitest';

import {
    splitNumber,
    splitStreet,
} from '~/features/account/addresses/street-number';

describe('a street that the browser filled in', () => {
    it.each([
        ['Voorbeeldstraat 12', '', 'Voorbeeldstraat', '12'],
        ['Lange Voorbeeldlaan 12 A', '', 'Lange Voorbeeldlaan', '12 A'],
        ['Voorbeeldplein, 3-5', '', 'Voorbeeldplein', '3-5'],
        ['Plein 1940 7', '', 'Plein 1940', '7'],
        ['Voorbeeldstraat 12', '12', 'Voorbeeldstraat', '12'],
    ])('splits "%s"', (street, number, name, found) => {
        expect(splitStreet({ number, street })).toEqual({
            number: found,
            street: name,
        });
    });

    it.each([
        ['Voorbeeldstraat', ''],
        ['Voorbeeldstraat 12', '14'],
        ['', ''],
    ])('leaves "%s" with number "%s" as it is', (street, number) => {
        expect(splitStreet({ number, street })).toBeNull();
    });
});

describe('a number with an addition', () => {
    it.each([
        ['12', '12', ''],
        ['12A', '12', 'A'],
        ['12-2', '12', '2'],
        [' 12 bis ', '12', 'bis'],
    ])('reads "%s"', (typed, number, addition) => {
        expect(splitNumber(typed)).toEqual({ addition, number });
    });

    it('needs a number at the start', () => {
        expect(splitNumber('A')).toBeNull();
    });
});
