import { Rounding, shareOf } from './divide.ts';

export const WHOLE_IN_HUNDREDTHS = 10_000;

export function vatInside(cents: number, vatRate: number): number {
    return shareOf(
        cents,
        vatRate,
        WHOLE_IN_HUNDREDTHS + vatRate,
        Rounding.HalfDown,
    );
}
