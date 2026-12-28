import {
    DEFAULT_LOCALE,
    type Locale,
    localeOr,
} from '@minomarkt/shared/values/locale';

export function documentLocale(): Locale {
    return localeOr(document.documentElement.lang, DEFAULT_LOCALE);
}
