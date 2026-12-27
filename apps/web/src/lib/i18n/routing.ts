import { DEFAULT_LOCALE, LOCALES } from '@minomarkt/shared/values/locale';
import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({
    alternateLinks: false,
    defaultLocale: DEFAULT_LOCALE,
    localeCookie: false,
    localeDetection: false,
    localePrefix: 'as-needed',
    locales: LOCALES,
});
