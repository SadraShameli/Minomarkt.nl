import { tz } from '@date-fns/tz';
import { format, type Locale } from 'date-fns';
import { nl } from 'date-fns/locale/nl';

import { SHOP_TIME_ZONE } from './dates.ts';
import type { Day, Moment } from './shapes/basics.ts';

const LANGUAGE = 'nl-NL';
const HUNDREDTHS = 100;

const DUTCH_DATES: Locale = {
    ...nl,
    localize: {
        ...nl.localize,
        month: (...input) => nl.localize.month(...input).replace(/\.$/, ''),
    },
};

const inShop = { in: tz(SHOP_TIME_ZONE), locale: DUTCH_DATES };

const conjunction = new Intl.ListFormat(LANGUAGE, { type: 'conjunction' });
const disjunction = new Intl.ListFormat(LANGUAGE, { type: 'disjunction' });

function dateIn(pattern: string) {
    return (value: Date | Day | Moment): string =>
        format(value, pattern, inShop);
}

export const dateText = dateIn('d MMMM yyyy');
export const dayText = dateIn('EEEE d MMMM yyyy');
export const dayWithoutYearText = dateIn('EEEE d MMMM');
export const dayMonthText = dateIn('d MMMM');
export const momentText = dateIn('d MMMM yyyy · HH:mm');
export const monthText = dateIn('MMM yyyy');
export const shortDayText = dateIn('d MMM yyyy');
export const shortDayMonthText = dateIn('d MMM');
export const shortMomentText = dateIn('d MMM yyyy HH:mm');
export const weekdayText = dateIn('EEEE');
export const shortWeekdayText = dateIn('EEEEEE');

export function numberText(
    value: number,
    options?: Intl.NumberFormatOptions,
): string {
    return new Intl.NumberFormat(LANGUAGE, options).format(value);
}

export function percentText(hundredths: number): string {
    return `${numberText(hundredths / HUNDREDTHS)}%`;
}

export function conjunctionText(names: Iterable<string>): string {
    return conjunction.format(names);
}

export function disjunctionText(names: Iterable<string>): string {
    return disjunction.format(names);
}
