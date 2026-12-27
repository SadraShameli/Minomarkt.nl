import { addDays, dayOf, momentOf, timeOf } from '@minomarkt/shared/dates';
import { Day } from '@minomarkt/shared/shapes/basics';
import { Role } from '@minomarkt/shared/values/people';
import { z } from 'zod';

const DAY_IN_MS = 86_400_000;
const DAYS_IN_WEEK = 7;
const DAYS_IN_YEAR_OF_WEEKS = 364;
const MONTHS_IN_YEAR = 12;
const LONGEST_DAYS = 3653;
const LETTERS_OF_DAY = 10;
const MIDNIGHT = '00:00';

export const PeriodChoice = {
    Today: 'today',
    Days7: '7_days',
    Days30: '30_days',
    Total: 'total',
    Own: 'own',
} as const;

export type PeriodChoice = (typeof PeriodChoice)[keyof typeof PeriodChoice];

export const ClosedKind = {
    Day: 'day',
    Week: 'week',
    Month: 'month',
} as const;

export type ClosedKind = (typeof ClosedKind)[keyof typeof ClosedKind];

export interface Period {
    readonly from: Day;
    readonly to: Day;
}

export function lengthOf({ from, to }: Period): number {
    return (Date.parse(to) - Date.parse(from)) / DAY_IN_MS + 1;
}

export const OwnPeriod = z
    .object({ from: Day, to: Day })
    .refine(({ from, to }) => from <= to, { path: ['to'] })
    .refine((period) => lengthOf(period) <= LONGEST_DAYS, { path: ['from'] });

export const PeriodQuestion = z.union([
    z.object({
        choice: z.enum([
            PeriodChoice.Today,
            PeriodChoice.Days7,
            PeriodChoice.Days30,
            PeriodChoice.Total,
        ]),
    }),
    z.object({ choice: z.literal(PeriodChoice.Own) }).and(OwnPeriod),
]);
export type PeriodQuestion = z.infer<typeof PeriodQuestion>;

export function periodAllowed(role: Role, { choice }: PeriodQuestion): boolean {
    return role === Role.Owner || choice === PeriodChoice.Today;
}

function lastDays(days: number, today: Day): Period {
    return { from: addDays(today, 1 - days), to: today };
}

export function periodOf(question: PeriodQuestion, now: Date): Period | null {
    const today = dayOf(now);
    switch (question.choice) {
        case PeriodChoice.Today: {
            return lastDays(1, today);
        }
        case PeriodChoice.Days7: {
            return lastDays(7, today);
        }
        case PeriodChoice.Days30: {
            return lastDays(30, today);
        }
        case PeriodChoice.Total: {
            return null;
        }
        case PeriodChoice.Own: {
            return { from: question.from, to: question.to };
        }
    }
}

export function movePeriod({ from, to }: Period, days: number): Period {
    return { from: addDays(from, days), to: addDays(to, days) };
}

export function periodBefore(period: Period): Period {
    return movePeriod(period, -lengthOf(period));
}

export function yearBefore(period: Period): Period {
    return movePeriod(period, -DAYS_IN_YEAR_OF_WEEKS);
}

function monthOf(day: Day, monthsBack: number): Period {
    const [year = 0, month = 0] = day.split('-').map(Number);
    const at = (months: number, dayOfMonth: number): Day =>
        new Date(Date.UTC(year, month - 1 + months, dayOfMonth))
            .toISOString()
            .slice(0, LETTERS_OF_DAY);
    return { from: at(-monthsBack, 1), to: at(1 - monthsBack, 0) };
}

export function monthsOf({ from, to }: Period): Period[] {
    const months: Period[] = [];
    for (
        let month = monthOf(from, 0);
        month.from <= to;
        month = monthOf(month.from, -1)
    ) {
        months.push(month);
    }
    return months;
}

export function closedPeriod(kind: ClosedKind, today: Day): Period {
    switch (kind) {
        case ClosedKind.Day: {
            return movePeriod({ from: today, to: today }, -1);
        }
        case ClosedKind.Week: {
            const daysSinceMonday =
                (new Date(today).getUTCDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
            const monday = addDays(today, -daysSinceMonday);
            return {
                from: addDays(monday, -DAYS_IN_WEEK),
                to: addDays(monday, -1),
            };
        }
        case ClosedKind.Month: {
            return monthOf(today, 1);
        }
    }
}

export function earlierClosed(
    kind: ClosedKind,
    period: Period,
): readonly Period[] {
    switch (kind) {
        case ClosedKind.Day: {
            return [
                movePeriod(period, -1),
                movePeriod(period, -DAYS_IN_WEEK),
                yearBefore(period),
            ];
        }
        case ClosedKind.Week: {
            return [periodBefore(period), yearBefore(period)];
        }
        case ClosedKind.Month: {
            return [
                monthOf(period.from, 1),
                monthOf(period.from, MONTHS_IN_YEAR),
            ];
        }
    }
}

export function sameTimeOn(day: Day, now: Date): Date {
    return momentOf(day, timeOf(now));
}

export function momentsOf({ from, to }: Period): { from: Date; until: Date } {
    return {
        from: momentOf(from, MIDNIGHT),
        until: momentOf(addDays(to, 1), MIDNIGHT),
    };
}

export function isIn(day: Day, { from, to }: Period): boolean {
    return from <= day && day <= to;
}

export function daysOf(period: Period): Day[] {
    return Array.from({ length: lengthOf(period) }, (_, place) =>
        addDays(period.from, place),
    );
}
