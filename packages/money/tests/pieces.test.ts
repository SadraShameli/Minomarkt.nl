import { centsForPieces } from '@minomarkt/money';
import { expect, it } from 'vitest';

it.each([
    [430, 2, 3, 645],
    [900, 3, 1, 300],
    [100, 3, 1, 33],
    [0, 1, 4, 0],
])('makes of %i cents for %i pieces the cents of %i', (...row) => {
    const [cents, pieces, wanted, expected] = row;
    expect(centsForPieces(cents, pieces, wanted)).toBe(expected);
});
