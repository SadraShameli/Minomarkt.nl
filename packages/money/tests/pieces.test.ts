import { centsForPieces, pricesOfPieces } from '@minomarkt/money';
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

it.each([
    [
        2687,
        3,
        [
            [896, 2],
            [895, 1],
        ],
    ],
    [2150, 2, [[1075, 2]]],
    [0, 2, [[0, 2]]],
])('divides %i cents over %i pieces without losing one', (...row) => {
    const [cents, pieces, expected] = row;
    const prices = pricesOfPieces(cents, pieces);
    expect(prices.map((one) => [one.cents, one.pieces])).toEqual(expected);
});
