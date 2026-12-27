import { pathInWords } from './address-words.ts';
import { DEFAULT_LOCALE, type Locale, LOCALES } from './values/locale.ts';

const OWN_PAGE = /^\/(?![/\\])/;
const HOME = /^\/(?=$|[?#])/;
const PATH = /^[^?#]*/;
const WITHOUT_LANGUAGE =
    /^\/(?:\.well-known|_next|admin|api|feed|internal|mail|menu-bestanden|menu-scherm|monitoring|print|staff|voorbeeld)(?=$|[/?#])/;
const FILES_OF_THE_SITE =
    /^\/(?:llms\.txt|manifest\.webmanifest|robots\.txt|sitemap\.xml)(?=$|[?#])/;

export interface LocalizedPath {
    readonly locale: Locale | null;
    readonly pathname: string;
}

export function hasLanguage(address: string): boolean {
    return !WITHOUT_LANGUAGE.test(address) && !FILES_OF_THE_SITE.test(address);
}

function inWords(address: string, locale: Locale): string {
    return address.replace(PATH, (path) => pathInWords(path, locale));
}

export function splitLocale(pathname: string): LocalizedPath {
    const segment = /^\/([^/?#]*)/.exec(pathname)?.[1]?.toLowerCase();
    const locale = LOCALES.find((candidate) => candidate === segment) ?? null;
    if (locale === null) {
        return { locale, pathname };
    }
    const rest = pathname.slice(locale.length + 1);
    return {
        locale,
        pathname: inWords(
            rest.startsWith('/') ? rest : `/${rest}`,
            DEFAULT_LOCALE,
        ),
    };
}

export function insideLocalePath(address: string, locale: Locale): string {
    return `/${locale}${address.replace(HOME, '')}`;
}

export function explicitLocalePath(address: string, locale: Locale): string {
    if (!OWN_PAGE.test(address) || !hasLanguage(address)) {
        return address;
    }
    const { pathname } = splitLocale(address);
    return insideLocalePath(inWords(pathname, locale), locale);
}

export function localizedPath(address: string, locale: Locale): string {
    if (!OWN_PAGE.test(address) || !hasLanguage(address)) {
        return address;
    }
    return locale === DEFAULT_LOCALE
        ? splitLocale(address).pathname
        : explicitLocalePath(address, locale);
}
