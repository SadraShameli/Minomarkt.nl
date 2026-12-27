import { Role } from '@minomarkt/shared/values/people';
import { describe, expect, it } from 'vitest';

import {
    ClosedKind,
    closedPeriod,
    daysOf,
    earlierClosed,
    isIn,
    lengthOf,
    momentsOf,
    monthsOf,
    periodAllowed,
    periodBefore,
    PeriodChoice,
    periodOf,
    PeriodQuestion,
    sameTimeOn,
    yearBefore,
} from '~/workflows/reports/read/period';

const NOW = new Date('2027-01-09T13:30:00.000Z');

describe('the months of a period', () => {
    it('follow each other without a gap, also over a year', () => {
        expect(monthsOf({ from: '2026-11-30', to: '2027-02-01' })).toEqual([
            { from: '2026-11-01', to: '2026-11-30' },
            { from: '2026-12-01', to: '2026-12-31' },
            { from: '2027-01-01', to: '2027-01-31' },
            { from: '2027-02-01', to: '2027-02-28' },
        ]);
    });

    it('are one month for one day', () => {
        expect(monthsOf({ from: '2027-01-31', to: '2027-01-31' })).toEqual([
            { from: '2027-01-01', to: '2027-01-31' },
        ]);
    });
});

describe('the chosen period', () => {
    it.each([
        ['2027-01-09T22:59:59.000Z', '2027-01-09'],
        ['2027-01-09T23:00:00.000Z', '2027-01-10'],
        ['2027-07-09T21:59:59.000Z', '2027-07-09'],
        ['2027-07-09T22:00:00.000Z', '2027-07-10'],
        ['2026-12-31T23:00:00.000Z', '2027-01-01'],
    ])('at %s is about the Dutch day %s', (now, day) => {
        expect(periodOf({ choice: PeriodChoice.Today }, new Date(now))).toEqual(
            { from: day, to: day },
        );
    });

    it('counts today in 7 and 30 days', () => {
        expect(periodOf({ choice: PeriodChoice.Days7 }, NOW)).toEqual({
            from: '2027-01-03',
            to: '2027-01-09',
        });
        expect(periodOf({ choice: PeriodChoice.Days30 }, NOW)).toEqual({
            from: '2026-12-11',
            to: '2027-01-09',
        });
    });

    it('has no first and last day for the total', () => {
        expect(periodOf({ choice: PeriodChoice.Total }, NOW)).toBeNull();
    });

    it.each([
        ['2027-02-01', '2027-01-01'],
        ['2015-01-01', '2027-01-01'],
        ['2027-02-30', '2027-03-01'],
    ])('refuses an own period from %s to %s', (from, to) => {
        const asked = { choice: PeriodChoice.Own, from, to };
        expect(PeriodQuestion.safeParse(asked).success).toBe(false);
    });

    it('takes an own period of ten years', () => {
        const asked = {
            choice: PeriodChoice.Own,
            from: '2017-01-01',
            to: '2026-12-31',
        };
        expect(PeriodQuestion.parse(asked)).toEqual(asked);
    });
});

describe('who may see a period', () => {
    it.each([
        PeriodChoice.Days7,
        PeriodChoice.Days30,
        PeriodChoice.Total,
    ] as const)('shows %s only to the owner', (choice) => {
        expect(periodAllowed(Role.Staff, { choice })).toBe(false);
        expect(periodAllowed(Role.Owner, { choice })).toBe(true);
    });

    it('shows an own period only to the owner', () => {
        const own = {
            choice: PeriodChoice.Own,
            from: '2027-01-09',
            to: '2027-01-09',
        } as const;
        expect(periodAllowed(Role.Staff, own)).toBe(false);
        expect(periodAllowed(Role.Owner, own)).toBe(true);
    });

    it('shows today to everybody', () => {
        const today = { choice: PeriodChoice.Today } as const;
        expect(periodAllowed(Role.Staff, today)).toBe(true);
        expect(periodAllowed(Role.Owner, today)).toBe(true);
    });
});

describe('a closed period', () => {
    it.each([
        ['2027-01-11', '2027-01-04', '2027-01-10'],
        ['2027-01-10', '2026-12-28', '2027-01-03'],
        ['2027-01-07', '2026-12-28', '2027-01-03'],
        ['2027-03-29', '2027-03-22', '2027-03-28'],
        ['2027-11-01', '2027-10-25', '2027-10-31'],
    ])('on %s is the week from %s to %s', (today, from, to) => {
        expect(closedPeriod(ClosedKind.Week, today)).toEqual({ from, to });
    });

    it.each([
        ['2027-01-04', '2026-12-01', '2026-12-31'],
        ['2028-03-04', '2028-02-01', '2028-02-29'],
        ['2027-03-31', '2027-02-01', '2027-02-28'],
    ])('on %s is the month from %s to %s', (today, from, to) => {
        expect(closedPeriod(ClosedKind.Month, today)).toEqual({ from, to });
    });

    it('is yesterday for a day', () => {
        expect(closedPeriod(ClosedKind.Day, '2027-01-01')).toEqual({
            from: '2026-12-31',
            to: '2026-12-31',
        });
    });

    it('compares a day with three earlier days', () => {
        const day = { from: '2027-01-09', to: '2027-01-09' };
        expect(
            earlierClosed(ClosedKind.Day, day).map(({ from }) => from),
        ).toEqual(['2027-01-08', '2027-01-02', '2026-01-10']);
    });

    it('compares a week with the one before and 364 days earlier', () => {
        const week = { from: '2027-01-04', to: '2027-01-10' };
        expect(earlierClosed(ClosedKind.Week, week)).toEqual([
            { from: '2026-12-28', to: '2027-01-03' },
            { from: '2026-01-05', to: '2026-01-11' },
        ]);
    });

    it('compares February of a leap year with whole months', () => {
        const february = { from: '2028-02-01', to: '2028-02-29' };
        expect(earlierClosed(ClosedKind.Month, february)).toEqual([
            { from: '2028-01-01', to: '2028-01-31' },
            { from: '2027-02-01', to: '2027-02-28' },
        ]);
    });
});

describe('an earlier period', () => {
    it('is as long and ends the day before', () => {
        expect(periodBefore({ from: '2027-03-01', to: '2027-03-30' })).toEqual({
            from: '2027-01-30',
            to: '2027-02-28',
        });
    });

    it('has the same weekdays a year before', () => {
        const day = { from: '2028-02-29', to: '2028-02-29' };
        const earlier = yearBefore(day);
        expect(earlier.from).toBe('2027-03-02');
        expect(new Date(earlier.from).getUTCDay()).toBe(
            new Date(day.from).getUTCDay(),
        );
    });

    it.each([
        ['2027-03-29T12:30:00.000Z', '2027-03-22', '2027-03-22T13:30:00.000Z'],
        ['2027-11-01T13:30:00.000Z', '2027-10-25', '2027-10-25T12:30:00.000Z'],
    ])('keeps the clock on the wall of %s', (now, day, moment) => {
        expect(sameTimeOn(day, new Date(now)).toISOString()).toBe(moment);
    });
});

describe('the days of a period', () => {
    it.each([
        ['2027-03-28', 23],
        ['2027-10-31', 25],
        ['2027-01-09', 24],
    ])('%s has %i hours', (day, hours) => {
        const { from, until } = momentsOf({ from: day, to: day });
        expect((until.getTime() - from.getTime()) / 3_600_000).toBe(hours);
    });

    it('counts and names every day over a clock change', () => {
        const period = { from: '2027-03-27', to: '2027-03-29' };
        expect(lengthOf(period)).toBe(3);
        expect(daysOf(period)).toEqual([
            '2027-03-27',
            '2027-03-28',
            '2027-03-29',
        ]);
    });

    it('holds its first and last day', () => {
        const period = { from: '2027-01-08', to: '2027-01-09' };
        expect(
            ['2027-01-07', '2027-01-08', '2027-01-09', '2027-01-10'].map(
                (day) => isIn(day, period),
            ),
        ).toEqual([false, true, true, false]);
    });
});
