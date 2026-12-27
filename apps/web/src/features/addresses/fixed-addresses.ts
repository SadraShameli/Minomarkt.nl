import { LOCALES } from '@minomarkt/shared/values/locale';

import { isUnder } from '~/lib/paths';
import { folders, routes } from '~/lib/routes';

interface ShopAddress {
    readonly isInBook?: boolean;
    readonly isWithoutLanguage?: boolean;
    readonly isWithoutSlash?: boolean;
    readonly path: string;
}

const SHOP_ADDRESSES: readonly ShopAddress[] = [
    { isWithoutLanguage: true, isWithoutSlash: true, path: '/.well-known' },
    { isWithoutLanguage: true, isWithoutSlash: true, path: '/_next' },
    { path: folders.account },
    { isWithoutSlash: true, path: routes.account.openLink },
    { isWithoutLanguage: true, isWithoutSlash: true, path: folders.admin },
    { path: folders.stopMessages },
    { path: folders.checkout },
    { isInBook: true, path: folders.allergen },
    { isWithoutLanguage: true, isWithoutSlash: true, path: folders.api },
    { isInBook: true, path: folders.cart },
    { isInBook: true, path: folders.diet },
    { isWithoutLanguage: true, path: folders.feed },
    { isInBook: true, path: folders.ingredient },
    { isWithoutLanguage: true, isWithoutSlash: true, path: folders.internal },
    { isWithoutLanguage: true, path: folders.mail },
    { isWithoutLanguage: true, isWithoutSlash: true, path: folders.menuFile },
    { isWithoutLanguage: true, isWithoutSlash: true, path: folders.menuDesign },
    { path: folders.ownData },
    { isInBook: true, isWithoutLanguage: true, path: folders.monitoring },
    { path: folders.newsletter },
    { isInBook: true, path: folders.package },
    { isWithoutLanguage: true, isWithoutSlash: true, path: '/print' },
    { isInBook: true, path: folders.dish },
    { isInBook: true, path: folders.category },
    { isInBook: true, path: folders.tag },
    { isWithoutLanguage: true, path: routes.sitemap },
    { isWithoutLanguage: true, isWithoutSlash: true, path: folders.staff },
    { isWithoutLanguage: true, path: folders.preview },
    { path: folders.stockAlert },
    { path: folders.shopMailbox },
    { path: folders.search },
];

const OWN_PATHS = SHOP_ADDRESSES.filter(({ isInBook }) => !isInBook).map(
    ({ path }) => path,
);
const PATHS_WITHOUT_SLASH = SHOP_ADDRESSES.filter(
    ({ isWithoutSlash }) => isWithoutSlash,
).map(({ path }) => path);
const PATHS_WITHOUT_LANGUAGE = SHOP_ADDRESSES.filter(
    ({ isWithoutLanguage }) => isWithoutLanguage,
).map(({ path }) => path);
const FIRST_PARTS = new Set<string | undefined>([
    ...SHOP_ADDRESSES.map(({ path }) => path.split('/', 2)[1]),
    ...LOCALES,
]);
const FILE_NAME = /\.[^/]+$/;

function isBelow(path: string, parents: readonly string[]): boolean {
    return parents.some((parent) => isUnder(path, parent));
}

export function isShopAddress(firstPart: string): boolean {
    return FIRST_PARTS.has(firstPart);
}

export function isWithoutSlash(path: string): boolean {
    return isBelow(path, PATHS_WITHOUT_SLASH);
}

export function isFile(path: string): boolean {
    return FILE_NAME.test(path);
}

export function hasLanguage(path: string): boolean {
    return !isFile(path) && !isBelow(path, PATHS_WITHOUT_LANGUAGE);
}

export function isOwnPath(path: string): boolean {
    return isBelow(path, OWN_PATHS);
}
