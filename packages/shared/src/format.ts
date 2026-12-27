import { tz } from '@date-fns/tz';
import { format, type Locale as DateLocale } from 'date-fns';
import { arMA } from 'date-fns/locale/ar-MA';
import { enGB } from 'date-fns/locale/en-GB';
import { nl } from 'date-fns/locale/nl';
import { pl } from 'date-fns/locale/pl';
import { ru } from 'date-fns/locale/ru';
import { tr } from 'date-fns/locale/tr';

import { SHOP_TIME_ZONE } from './dates.ts';
import { DEFAULT_LOCALE, Locale, LOCALE_TAGS } from './values/locale.ts';

const HUNDREDTHS_IN_WHOLE = 10_000;
const PERCENT_DECIMALS = 2;

const DUTCH_DATES: DateLocale = {
    ...nl,
    localize: {
        ...nl.localize,
        month: (...input) => nl.localize.month(...input).replace(/\.$/, ''),
    },
};

const DATE_LOCALES: Readonly<Record<Locale, DateLocale>> = {
    [Locale.Dutch]: DUTCH_DATES,
    [Locale.English]: enGB,
    [Locale.Turkish]: tr,
    [Locale.Polish]: pl,
    [Locale.Arabic]: arMA,
    [Locale.Russian]: ru,
};

const inShop = tz(SHOP_TIME_ZONE);

function withWeekday(date: string): Readonly<Record<Locale, string>> {
    return {
        [Locale.Dutch]: `EEEE ${date}`,
        [Locale.English]: `EEEE ${date}`,
        [Locale.Turkish]: `${date} EEEE`,
        [Locale.Polish]: `EEEE, ${date}`,
        [Locale.Arabic]: `EEEE ${date}`,
        [Locale.Russian]: `EEEE, ${date}`,
    };
}

function dateIn(pattern: Readonly<Record<Locale, string>> | string) {
    return (
        value: Date | string,
        locale: Locale = DEFAULT_LOCALE,
    ): string =>
        format(value, typeof pattern === 'string' ? pattern : pattern[locale], {
            in: inShop,
            locale: DATE_LOCALES[locale],
        });
}

export const dateText = dateIn('d MMMM yyyy');
export const dayText = dateIn(withWeekday('d MMMM yyyy'));
export const dayWithoutYearText = dateIn(withWeekday('d MMMM'));
export const dayMonthText = dateIn('d MMMM');
export const momentText = dateIn('d MMMM yyyy · HH:mm');
export const monthText = dateIn('LLL yyyy');
export const shortDayText = dateIn('d MMM yyyy');
export const shortDayMonthText = dateIn('d MMM');
export const shortMomentText = dateIn('d MMM yyyy HH:mm');
export const weekdayText = dateIn('EEEE');
export const shortWeekdayText = dateIn('EEEEEE');

export function numberText(
    value: number,
    options?: Intl.NumberFormatOptions,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return new Intl.NumberFormat(LOCALE_TAGS[locale], options).format(value);
}

export function percentText(
    hundredths: number,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return numberText(
        hundredths / HUNDREDTHS_IN_WHOLE,
        { maximumFractionDigits: PERCENT_DECIMALS, style: 'percent' },
        locale,
    );
}

function listText(type: Intl.ListFormatType) {
    return (
        names: Iterable<string>,
        locale: Locale = DEFAULT_LOCALE,
    ): string =>
        new Intl.ListFormat(LOCALE_TAGS[locale], { type }).format(names);
}

export const conjunctionText = listText('conjunction');
export const disjunctionText = listText('disjunction');
