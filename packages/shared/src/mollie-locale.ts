import { Locale } from './values/locale.ts';

const SPOKEN = {
    [Locale.Dutch]: 'nl_NL',
    [Locale.English]: 'en_GB',
    [Locale.German]: 'de_DE',
    [Locale.Turkish]: 'tr_TR',
    [Locale.Polish]: 'pl_PL',
} as const satisfies Partial<Record<Locale, string>>;

export type MollieLocale = (typeof SPOKEN)[keyof typeof SPOKEN];

export function speaksAtMollie(locale: Locale): locale is keyof typeof SPOKEN {
    return locale in SPOKEN;
}

export function mollieLocale(locale: Locale): MollieLocale {
    return SPOKEN[speaksAtMollie(locale) ? locale : Locale.English];
}
