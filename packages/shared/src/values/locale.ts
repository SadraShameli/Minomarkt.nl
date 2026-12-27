import * as z from 'zod';

export const Locale = {
    Dutch: 'nl',
    English: 'en',
    Turkish: 'tr',
    Polish: 'pl',
    Arabic: 'ar',
    Russian: 'ru',
} as const;

export type Locale = (typeof Locale)[keyof typeof Locale];

export const DEFAULT_LOCALE = Locale.Dutch;

export const LOCALES: readonly Locale[] = Object.values(Locale);

export const Direction = {
    LeftToRight: 'ltr',
    RightToLeft: 'rtl',
} as const;

export type Direction = (typeof Direction)[keyof typeof Direction];

export const LOCALE_NAMES: Readonly<Record<Locale, string>> = {
    [Locale.Dutch]: 'Nederlands',
    [Locale.English]: 'English',
    [Locale.Turkish]: 'Türkçe',
    [Locale.Polish]: 'Polski',
    [Locale.Arabic]: 'العربية',
    [Locale.Russian]: 'Русский',
};

export const LOCALE_TAGS: Readonly<Record<Locale, string>> = {
    [Locale.Dutch]: 'nl-NL',
    [Locale.English]: 'en-GB',
    [Locale.Turkish]: 'tr-TR',
    [Locale.Polish]: 'pl-PL',
    [Locale.Arabic]: 'ar-MA',
    [Locale.Russian]: 'ru-RU',
};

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
    return locale === Locale.Arabic
        ? Direction.RightToLeft
        : Direction.LeftToRight;
}
