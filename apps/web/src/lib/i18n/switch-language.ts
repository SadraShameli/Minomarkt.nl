import { localizedPath } from '@minomarkt/shared/locale-path';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { writeCookie } from '~/features/consent/choice';

import { LOCALE_COOKIE, LOCALE_COOKIE_SECONDS } from './locale-cookie';

type Address = Pick<Location, 'hash' | 'pathname' | 'search'>;

function pathOfPage(locale: Locale): string | undefined {
    const link = document.querySelector<HTMLLinkElement>(
        `link[rel="alternate"][hreflang="${locale}"]`,
    );
    return link === null ? undefined : new URL(link.href).pathname;
}

export function pageInLanguage(
    { hash, pathname, search }: Address,
    locale: Locale,
): string {
    const path =
        pathOfPage(locale) ??
        localizedPath(pathOfPage(DEFAULT_LOCALE) ?? pathname, locale);
    return `${path}${search}${hash}`;
}

export function switchLanguage(address: Address, locale: Locale): void {
    writeCookie(LOCALE_COOKIE, locale, LOCALE_COOKIE_SECONDS);
    window.location.assign(pageInLanguage(address, locale));
}
