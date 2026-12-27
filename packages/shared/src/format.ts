import { tz } from '@date-fns/tz';
import { format, type Locale as DateLocale } from 'date-fns';
import { enUS } from 'date-fns/locale/en-US';

import { DATE_WORDS } from './date-words.ts';
import { SHOP_TIME_ZONE } from './dates.ts';
import { DEFAULT_LOCALE, LANGUAGES, type Locale } from './values/locale.ts';

const HUNDREDTHS_IN_WHOLE = 10_000;
const PERCENT_DECIMALS = 2;
const FIRST_DAY = /^d(?= )/;

interface DateOrder {
    readonly day?: string;
    readonly withWeekday?: (date: string) => string;
}

const afterComma = (date: string): string => `EEEE, ${date}`;

const DATE_ORDERS: Readonly<Partial<Record<Locale, DateOrder>>> = {
    de: { day: 'd.', withWeekday: afterComma },
    tr: { withWeekday: (date) => `${date} EEEE` },
    pl: { withWeekday: afterComma },
    uk: { withWeekday: afterComma },
};

function namesIn(locale: Locale): DateLocale {
    const {
        months,
        shortMonths = months,
        shortMonthsAlone = shortMonths,
        shortWeekdays,
        weekdays,
    } = DATE_WORDS[locale];
    return {
        ...enUS,
        localize: {
            ...enUS.localize,
            day: (day, options) =>
                (options?.width === 'wide' ? weekdays : shortWeekdays)[day],
            month: (month, options) => {
                if (options?.width === 'wide') {
                    return months[month];
                }
                return options?.context === 'standalone'
                    ? shortMonthsAlone[month]
                    : shortMonths[month];
            },
        },
    };
}

const inShop = tz(SHOP_TIME_ZONE);

const DUTCH_LANGUAGES = new Intl.DisplayNames(LANGUAGES.nl.tag, {
    type: 'language',
});

function dateIn(pattern: string, hasWeekday = false) {
    return (value: Date | string, locale: Locale = DEFAULT_LOCALE): string => {
        const {
            day = 'd',
            withWeekday = (date: string) => `EEEE ${date}`,
        } = DATE_ORDERS[locale] ?? {};
        const date = pattern.replace(FIRST_DAY, day);
        return format(value, hasWeekday ? withWeekday(date) : date, {
            in: inShop,
            locale: namesIn(locale),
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
export const shortWeekdayText = dateIn('EEE');
export const weekdayText = dateIn('EEEE');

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
