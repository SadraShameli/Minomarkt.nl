import { LOCALES } from '@minomarkt/shared/values/locale';

import { isUnder } from '~/lib/paths';
import { folders, routes } from '~/lib/routes';

interface ShopAddress {
    readonly isInBook?: boolean;
    readonly isWithoutSlash?: boolean;
    readonly path: string;
}

const SHOP_ADDRESSES: readonly ShopAddress[] = [
    { isWithoutSlash: true, path: '/.well-known' },
    { isWithoutSlash: true, path: '/_next' },
    { path: folders.account },
    { isWithoutSlash: true, path: routes.account.openLink },
    { isWithoutSlash: true, path: folders.admin },
    { path: folders.stopMessages },
    { path: folders.checkout },
    { isInBook: true, path: folders.allergen },
    { isWithoutSlash: true, path: folders.api },
    { isInBook: true, path: folders.cart },
    { isInBook: true, path: folders.diet },
    { path: folders.feed },
    { isInBook: true, path: folders.ingredient },
    { isWithoutSlash: true, path: folders.internal },
    { path: folders.mail },
    { isWithoutSlash: true, path: folders.menuFile },
    { isWithoutSlash: true, path: folders.menuDesign },
    { path: folders.ownData },
    { isInBook: true, path: folders.monitoring },
    { path: folders.newsletter },
    { isInBook: true, path: folders.offers },
    { isInBook: true, path: folders.package },
    { isWithoutSlash: true, path: '/print' },
    { isInBook: true, path: folders.dish },
    { isInBook: true, path: folders.category },
    { isInBook: true, path: folders.tag },
    { path: routes.sitemap },
    { isWithoutSlash: true, path: folders.staff },
    { path: folders.preview },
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
const FIRST_PARTS = new Set<string | undefined>([
    ...SHOP_ADDRESSES.map(({ path }) => path.split('/', 2)[1]),
    ...LOCALES,
]);
const FILE_NAME = /\.[^/]+$/;
const PLACES_WITHOUT_LANGUAGE =
    /^\/(?:\.well-known\/change-password|_next\/.+|admin(?:\/.*)?|api\/.+|feed|internal\/[^/]+|mail\/(?:gabarito-latin(?:-ext)?\.woff2|logo\.png)|menu-bestanden\/[^/]+|menu-scherm\/[a-z]{2}\/[^/]+|monitoring|staff\/(?:callback|leave|start)|voorbeeld(?:\/[^/]+\/[^/]+\/[^/]+)?|[^/]+\.(?:txt|webmanifest|xml))\/?$/;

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

export function isPlaceWithoutLanguage(path: string): boolean {
    return PLACES_WITHOUT_LANGUAGE.test(path);
}

export function isOwnPath(path: string): boolean {
    return isBelow(path, OWN_PATHS);
}
