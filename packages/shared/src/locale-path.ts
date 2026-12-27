import { DEFAULT_LOCALE, type Locale, LOCALES } from './values/locale.ts';

const DEFAULT_ALTERNATE = 'x-default';
const OWN_PAGE = /^\/(?![/\\])/;
const HOME = /^\/(?=$|[?#])/;

export interface LocalizedPath {
    readonly locale: Locale | null;
    readonly pathname: string;
}

export function splitLocale(pathname: string): LocalizedPath {
    const segment = /^\/([^/?#]*)/.exec(pathname)?.[1]?.toLowerCase();
    const locale = LOCALES.find((candidate) => candidate === segment) ?? null;
    if (locale === null) {
        return { locale, pathname };
    }
    const rest = pathname.slice(locale.length + 1);
    return { locale, pathname: rest.startsWith('/') ? rest : `/${rest}` };
}

export function explicitLocalePath(address: string, locale: Locale): string {
    if (!OWN_PAGE.test(address)) {
        return address;
    }
    const { pathname } = splitLocale(address);
    return `/${locale}${pathname.replace(HOME, '')}`;
}

export function localizedPath(address: string, locale: Locale): string {
    if (!OWN_PAGE.test(address)) {
        return address;
    }
    return locale === DEFAULT_LOCALE
        ? splitLocale(address).pathname
        : explicitLocalePath(address, locale);
}

export function languageAlternates(
    address: string,
): Readonly<Record<string, string>> {
    return {
        ...Object.fromEntries(
            LOCALES.map((locale) => [locale, localizedPath(address, locale)]),
        ),
        [DEFAULT_ALTERNATE]: localizedPath(address, DEFAULT_LOCALE),
    };
}
