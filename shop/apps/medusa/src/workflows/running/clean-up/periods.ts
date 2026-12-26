import { dayOf, momentOf } from '@minomarkt/shared/dates';
import type { Day } from '@minomarkt/shared/shapes/basics';

const YEARS_OF_BOOKS = 7;

export function firstDayOfBooks(now: Date): Day {
    const year = Number(dayOf(now).slice(0, 4));
    return `${year - YEARS_OF_BOOKS}-01-01`;
}

export function startOfBooks(now: Date): Date {
    return momentOf(firstDayOfBooks(now), '00:00');
}
