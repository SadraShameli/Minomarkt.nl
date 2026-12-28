import { tz } from '@date-fns/tz';
import {
    addDays,
    dayOf,
    momentOf,
    SHOP_TIME_ZONE,
    timeOf,
} from '@minomarkt/shared/dates';
import { Day } from '@minomarkt/shared/shapes/basics';
import { Role } from '@minomarkt/shared/values/people';
import {
    addDays as addDaysToMoment,
    addMonths,
    addQuarters,
    addWeeks,
    addYears,
    startOfDay,
    startOfMonth,
    startOfQuarter,
    startOfWeek,
    startOfYear,
} from 'date-fns';
import { z } from 'zod';

const DAY_IN_MS = 86_400_000;
const DAYS_IN_WEEK = 7;
const DAYS_IN_YEAR_OF_WEEKS = 364;
const MONTHS_IN_YEAR = 12;
const LONGEST_DAYS = 3653;
const MIDNIGHT = '00:00';
const NOON = '12:00';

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

export const CalendarUnit = {
    ...ClosedKind,
    Quarter: 'quarter',
    Year: 'year',
} as const;

export type CalendarUnit = (typeof CalendarUnit)[keyof typeof CalendarUnit];

export interface Period {
    readonly from: Day;
    readonly to: Day;
}

const inShop = { in: tz(SHOP_TIME_ZONE), weekStartsOn: 1 } as const;

type InShop = typeof inShop;

interface CalendarSteps {
    readonly add: (moment: Date, amount: number, options: InShop) => Date;
    readonly startOf: (moment: Date, options: InShop) => Date;
}

const CALENDAR: Readonly<Record<CalendarUnit, CalendarSteps>> = {
    [CalendarUnit.Day]: { add: addDaysToMoment, startOf: startOfDay },
    [CalendarUnit.Week]: { add: addWeeks, startOf: startOfWeek },
    [CalendarUnit.Month]: { add: addMonths, startOf: startOfMonth },
    [CalendarUnit.Quarter]: { add: addQuarters, startOf: startOfQuarter },
    [CalendarUnit.Year]: { add: addYears, startOf: startOfYear },
};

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

export function lastDays(days: number, today: Day): Period {
    return { from: addDays(today, 1 - days), to: today };
}

export function periodAround(day: Day, unit: CalendarUnit, back = 0): Period {
    const { add, startOf } = CALENDAR[unit];
    const start = startOf(momentOf(day, NOON), inShop);
    return {
        from: dayOf(add(start, -back, inShop)),
        to: addDays(dayOf(add(start, 1 - back, inShop)), -1),
    };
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

export function monthsOf({ from, to }: Period): Period[] {
    const months: Period[] = [];
    for (
        let month = periodAround(from, CalendarUnit.Month);
        month.from <= to;
        month = periodAround(month.from, CalendarUnit.Month, -1)
    ) {
        months.push(month);
    }
    return months;
}

export function closedPeriod(kind: ClosedKind, today: Day): Period {
    return periodAround(today, kind, 1);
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
                periodAround(period.from, kind, 1),
                periodAround(period.from, kind, MONTHS_IN_YEAR),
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
