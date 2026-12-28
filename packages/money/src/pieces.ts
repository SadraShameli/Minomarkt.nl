import { groupedBy } from '@minomarkt/shared/grouped';

import { divideAmount, Rounding, shareOf } from './divide.ts';

export type EqualPieces = { cents: number; pieces: number };

export function centsForPieces(
    cents: number,
    pieces: number,
    wanted: number,
): number {
    return shareOf(cents, wanted, pieces, Rounding.HalfUp);
}

export function pricesOfPieces(cents: number, pieces: number): EqualPieces[] {
    const prices = divideAmount(
        cents,
        Array.from({ length: pieces }, () => 1),
    );
    return [...groupedBy(prices, (price) => price)].map(([price, same]) => ({
        cents: price,
        pieces: same.length,
    }));
}
