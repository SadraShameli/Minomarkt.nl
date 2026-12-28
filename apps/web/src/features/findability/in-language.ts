import type { CompanyForSite } from '@minomarkt/shared/shapes/site-settings';
import {
    DEFAULT_LOCALE,
    LANGUAGES,
    type Locale,
    LOCALES,
} from '@minomarkt/shared/values/locale';

import type { Translator } from '~/lib/i18n/translator';

const CALENDAR_AND_DIGITS = /-u-.+$/;

export interface InLanguage {
    readonly locale: Locale;
    readonly t: Translator<'findability'>;
}

export type Place = Pick<CompanyForSite['address'], 'city' | 'locality'>;

export function inTown({ city }: Pick<Place, 'city'>, { t }: InLanguage) {
    return t('town', { city });
}

export function atPlace(
    { city, locality }: Place,
    language: InLanguage,
): string {
    return language.locale === DEFAULT_LOCALE
        ? inTown({ city: `${locality || city}, ${city}` }, language)
        : inTown({ city }, language);
}

export function languageTag(locale: Locale): string {
    return LANGUAGES[locale].tag.replace(CALENDAR_AND_DIGITS, '');
}

export function offeredIn(titleLanguages: readonly Locale[]): Locale[] {
    return LOCALES.filter(
        (locale) =>
            locale === DEFAULT_LOCALE || titleLanguages.includes(locale),
    );
}
