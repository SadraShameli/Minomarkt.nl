import { Rounding, shareOf } from './divide.ts';

export function centsForPieces(
    cents: number,
    pieces: number,
    wanted: number,
): number {
    return shareOf(cents, wanted, pieces, Rounding.HalfUp);
}
