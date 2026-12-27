import * as z from 'zod';

export const Locale = {
    Dutch: 'nl',
    English: 'en',
    German: 'de',
    Turkish: 'tr',
    Arabic: 'ar',
    Persian: 'fa',
    Polish: 'pl',
    Ukrainian: 'uk',
} as const;

export type Locale = (typeof Locale)[keyof typeof Locale];

export const Direction = {
    LeftToRight: 'ltr',
    RightToLeft: 'rtl',
} as const;

export type Direction = (typeof Direction)[keyof typeof Direction];

interface Language {
    readonly direction?: Direction;
    readonly name: string;
    readonly tag: string;
}

export const LANGUAGES: Readonly<Record<Locale, Language>> = {
    nl: { name: 'Nederlands', tag: 'nl-NL' },
    en: { name: 'English', tag: 'en-GB' },
    de: { name: 'Deutsch', tag: 'de-DE' },
    tr: { name: 'Türkçe', tag: 'tr-TR' },
    ar: { direction: Direction.RightToLeft, name: 'العربية', tag: 'ar-MA' },
    fa: {
        direction: Direction.RightToLeft,
        name: 'فارسی',
        tag: 'fa-IR-u-ca-gregory-nu-latn',
    },
    pl: { name: 'Polski', tag: 'pl-PL' },
    uk: { name: 'Українська', tag: 'uk-UA' },
};

export const DEFAULT_LOCALE = Locale.Dutch;

export const LOCALES: readonly Locale[] = Object.values(Locale);

export const StoredLocale = z
    .enum(Locale)
    .default(DEFAULT_LOCALE)
    .catch(DEFAULT_LOCALE);

export function isLocale(value: unknown): value is Locale {
    return LOCALES.some((locale) => locale === value);
}

export function localeOr(value: unknown, other: Locale): Locale {
    return isLocale(value) ? value : other;
}

export function directionOf(locale: Locale): Direction {
    return LANGUAGES[locale].direction ?? Direction.LeftToRight;
}
