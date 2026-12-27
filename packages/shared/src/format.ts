import { tz } from '@date-fns/tz';
import { format, type Locale as DateLocale } from 'date-fns';
import { arMA } from 'date-fns/locale/ar-MA';
import { de } from 'date-fns/locale/de';
import { enGB } from 'date-fns/locale/en-GB';
import { faIR } from 'date-fns/locale/fa-IR';
import { nl } from 'date-fns/locale/nl';
import { pl } from 'date-fns/locale/pl';
import { tr } from 'date-fns/locale/tr';
import { uk } from 'date-fns/locale/uk';

import { SHOP_TIME_ZONE } from './dates.ts';
import { DEFAULT_LOCALE, LANGUAGES, type Locale } from './values/locale.ts';

const HUNDREDTHS_IN_WHOLE = 10_000;
const PERCENT_DECIMALS = 2;
const FIRST_DAY = /^d(?= )/;

interface Dates {
    readonly day?: string;
    readonly names: DateLocale;
    readonly shortWeekday?: string;
    readonly withWeekday?: (date: string) => string;
}

const DUTCH_NAMES: DateLocale = {
    ...nl,
    localize: {
        ...nl.localize,
        month: (...input) => nl.localize.month(...input).replace(/\.$/, ''),
    },
};

function withWholeMonths(names: DateLocale): DateLocale {
    return {
        ...names,
        localize: {
            ...names.localize,
            month: (month, options) =>
                names.localize.month(month, { ...options, width: 'wide' }),
        },
    };
}

const afterComma = (date: string): string => `EEEE, ${date}`;

const DATES: Readonly<Record<Locale, Dates>> = {
    nl: { names: DUTCH_NAMES },
    en: { names: enGB, shortWeekday: 'EEE' },
    de: { day: 'd.', names: de, withWeekday: afterComma },
    tr: {
        names: tr,
        shortWeekday: 'EEE',
        withWeekday: (date) => `${date} EEEE`,
    },
    ar: { names: withWholeMonths(arMA) },
    fa: { names: withWholeMonths(faIR), shortWeekday: 'EEEEE' },
    pl: { names: pl, shortWeekday: 'EEE', withWeekday: afterComma },
    uk: { names: uk, withWeekday: afterComma },
};

const inShop = tz(SHOP_TIME_ZONE);

const DUTCH_LANGUAGES = new Intl.DisplayNames(LANGUAGES.nl.tag, {
    type: 'language',
});

function dateIn(pattern: string, hasWeekday = false) {
    return (value: Date | string, locale: Locale = DEFAULT_LOCALE): string => {
        const {
            day = 'd',
            names,
            withWeekday = (date: string) => `EEEE ${date}`,
        } = DATES[locale];
        const date = pattern.replace(FIRST_DAY, day);
        return format(value, hasWeekday ? withWeekday(date) : date, {
            in: inShop,
            locale: names,
        });
    };
}

export const dateText = dateIn('d MMMM yyyy');
export const dayText = dateIn('d MMMM yyyy', true);
export const dayWithoutYearText = dateIn('d MMMM', true);
export const dayMonthText = dateIn('d MMMM');
export const momentText = dateIn('d MMMM yyyy · HH:mm');
export const monthText = dateIn('LLL yyyy');
export const shortDayText = dateIn('d MMM yyyy');
export const shortDayMonthText = dateIn('d MMM');
export const shortMomentText = dateIn('d MMM yyyy HH:mm');
export const weekdayText = dateIn('EEEE');

export function shortWeekdayText(
    value: Date | string,
    locale: Locale = DEFAULT_LOCALE,
): string {
    const { shortWeekday = 'EEEEEE' } = DATES[locale];
    return dateIn(shortWeekday)(value, locale);
}

export function numberText(
    value: number,
    options?: Intl.NumberFormatOptions,
    locale: Locale = DEFAULT_LOCALE,
): string {
    return new Intl.NumberFormat(LANGUAGES[locale].tag, options).format(value);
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
    return (names: Iterable<string>, locale: Locale = DEFAULT_LOCALE): string =>
        new Intl.ListFormat(LANGUAGES[locale].tag, { type }).format(names);
}

export const conjunctionText = listText('conjunction');
export const disjunctionText = listText('disjunction');

export function foreignLanguageName(locale: Locale): string | null {
    return locale === DEFAULT_LOCALE
        ? null
        : (DUTCH_LANGUAGES.of(locale) ?? null);
}
