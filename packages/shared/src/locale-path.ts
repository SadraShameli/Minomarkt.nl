import { dutchWords, pathInWords } from './address-words.ts';
import { DEFAULT_LOCALE, type Locale, LOCALES } from './values/locale.ts';

const OWN_PAGE = /^\/(?![/\\])/;
const HOME = /^\/(?=$|[?#])/;
const PATH = /^[^?#]*/;

export const FOLDERS_WITHOUT_LANGUAGE = [
    '.well-known',
    '_next',
    'admin',
    'api',
    'feed',
    'internal',
    'mail',
    'menu-bestanden',
    'menu-scherm',
    'monitoring',
    'print',
    'staff',
    'voorbeeld',
] as const;
export const FILES_OF_THE_SITE = [
    'llms.txt',
    'manifest.webmanifest',
    'robots.txt',
    'sitemap.xml',
] as const;

function oneOf(names: readonly string[]): string {
    return `(?:${names.join('|').replaceAll('.', String.raw`\.`)})`;
}

const IN_FOLDER = new RegExp(`^/${oneOf(FOLDERS_WITHOUT_LANGUAGE)}(?=$|[/?#])`);
const IS_FILE = new RegExp(`^/${oneOf(FILES_OF_THE_SITE)}(?=$|[?#])`);

export interface LocalizedPath {
    readonly locale: Locale | null;
    readonly pathname: string;
}

export function hasLanguage(address: string): boolean {
    return !IN_FOLDER.test(address) && !IS_FILE.test(address);
}

function changePath(address: string, change: (path: string) => string): string {
    return address.replace(PATH, change);
}

function takePrefix(address: string): {
    readonly locale: Locale | null;
    readonly rest: string;
} {
    const segment = /^\/([^/?#]*)/.exec(address)?.[1]?.toLowerCase();
    const locale = LOCALES.find((candidate) => candidate === segment) ?? null;
    const rest = locale === null ? address : address.slice(locale.length + 1);
    return { locale, rest: rest.startsWith('/') ? rest : `/${rest}` };
}

export function splitLocale(address: string): LocalizedPath {
    const { locale, rest } = takePrefix(address);
    return {
        locale,
        pathname: changePath(rest, (path) =>
            dutchWords(path, [locale ?? DEFAULT_LOCALE]),
        ),
    };
}

export function isInOneLanguage(address: string): boolean {
    const { locale, rest } = takePrefix(address);
    const right = changePath(rest, (path) =>
        pathInWords(dutchWords(path), locale ?? DEFAULT_LOCALE),
    );
    return rest.toLowerCase() === right.toLowerCase();
}

function outsidePath(address: string, locale: Locale): string {
    return changePath(splitLocale(address).pathname, (path) =>
        pathInWords(path, locale),
    );
}

export function insideLocalePath(address: string, locale: Locale): string {
    return `/${locale}${address.replace(HOME, '')}`;
}

export function explicitLocalePath(address: string, locale: Locale): string {
    return OWN_PAGE.test(address) && hasLanguage(address)
        ? insideLocalePath(outsidePath(address, locale), locale)
        : address;
}

export function localizedPath(address: string, locale: Locale): string {
    if (locale !== DEFAULT_LOCALE) {
        return explicitLocalePath(address, locale);
    }
    return OWN_PAGE.test(address) && hasLanguage(address)
        ? outsidePath(address, locale)
        : address;
}
