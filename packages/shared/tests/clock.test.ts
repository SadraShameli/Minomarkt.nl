import { expect, it, vi } from 'vitest';

import { addDays, addMinutes, dayOf, timeOf } from '../src/dates.ts';
import {
    dateText,
    dayMonthText,
    dayText,
    dayWithoutYearText,
    momentText,
    monthText,
    shortDayMonthText,
    shortDayText,
    shortMomentText,
    shortWeekdayText,
    weekdayText,
} from '../src/format.ts';

const clock = vi.hoisted(() => {
    const readings = { count: 0 };
    vi.stubGlobal(
        'Date',
        new Proxy(Date, {
            construct: (original, given: unknown[], maker) => {
                readings.count += given.length === 0 ? 1 : 0;
                return Reflect.construct(original, given, maker) as Date;
            },
            get: (original, name) => {
                readings.count += name === 'now' ? 1 : 0;
                return Reflect.get(original, name) as unknown;
            },
        }),
    );
    return readings;
});

const ISO = '2027-01-09T22:59:00.000Z';
const DAY = '2027-01-09';

function readingsOf(work: () => unknown): number {
    const before = clock.count;
    work();
    return clock.count - before;
}

it('is seen when it is read', () => {
    expect(readingsOf(() => new Date())).toBe(1);
    expect(readingsOf(() => Date.now())).toBe(1);
    expect(readingsOf(() => new Date(ISO))).toBe(0);
});

it.each(
    Object.entries({
        addDays: () => addDays(DAY, 1),
        addMinutes: () => addMinutes(new Date(ISO), 30),
        dateText: () => dateText(ISO),
        dayMonthText: () => dayMonthText(DAY),
        dayOf: () => dayOf(new Date(ISO)),
        dayText: () => dayText(DAY),
        dayWithoutYearText: () => dayWithoutYearText(DAY),
        momentText: () => momentText(ISO),
        monthText: () => monthText(DAY),
        shortDayMonthText: () => shortDayMonthText(DAY),
        shortDayText: () => shortDayText(DAY),
        shortMomentText: () => shortMomentText(ISO),
        shortWeekdayText: () => shortWeekdayText(DAY),
        timeOf: () => timeOf(new Date(ISO)),
        weekdayText: () => weekdayText(DAY),
    }),
)('is not read by %s, or no page with it could be kept', (_name, work) => {
    expect(readingsOf(work)).toBe(0);
});
