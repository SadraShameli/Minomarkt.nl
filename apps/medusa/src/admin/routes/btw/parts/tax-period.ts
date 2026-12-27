import { addDays } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';

import type { Period } from '~/workflows/reports/read/period';

const MONTHS_IN_QUARTER = 3;

export const TaxPeriod = {
    Day: 'day',
    Month: 'month',
    Quarter: 'quarter',
    Own: 'own',
} as const;

export type TaxPeriod = (typeof TaxPeriod)[keyof typeof TaxPeriod];

function monthsFrom(year: number, month: number, months: number): Period {
    const first = (place: number): Day =>
        new Date(Date.UTC(year, place, 1)).toISOString().slice(0, 10);
    return { from: first(month), to: addDays(first(month + months), -1) };
}

export function taxPeriodOf(
    kind: Exclude<TaxPeriod, typeof TaxPeriod.Own>,
    day: Day,
): Period {
    const [year = 0, month = 1] = day.split('-').map(Number);
    switch (kind) {
        case TaxPeriod.Day: {
            return { from: day, to: day };
        }
        case TaxPeriod.Month: {
            return monthsFrom(year, month - 1, 1);
        }
        case TaxPeriod.Quarter: {
            return monthsFrom(
                year,
                month - 1 - ((month - 1) % MONTHS_IN_QUARTER),
                MONTHS_IN_QUARTER,
            );
        }
    }
}
