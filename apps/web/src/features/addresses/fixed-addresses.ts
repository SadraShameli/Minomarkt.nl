import { isUnder } from '~/lib/paths';

interface ShopAddress {
    readonly isInBook?: boolean;
    readonly isWithoutSlash?: boolean;
    readonly path: string;
}

const SHOP_ADDRESSES: readonly ShopAddress[] = [
    { isWithoutSlash: true, path: '/.well-known' },
    { isWithoutSlash: true, path: '/_next' },
    { path: '/account' },
    { isWithoutSlash: true, path: '/account/link/open' },
    { isWithoutSlash: true, path: '/admin' },
    { path: '/afmelden' },
    { path: '/afrekenen' },
    { isInBook: true, path: '/allergen' },
    { isWithoutSlash: true, path: '/api' },
    { isInBook: true, path: '/cart' },
    { isInBook: true, path: '/diet' },
    { path: '/feed' },
    { isInBook: true, path: '/ingredient' },
    { isWithoutSlash: true, path: '/internal' },
    { path: '/mail' },
    { isWithoutSlash: true, path: '/menu-bestanden' },
    { isWithoutSlash: true, path: '/menu-scherm' },
    { path: '/mijn-gegevens' },
    { isInBook: true, path: '/monitoring' },
    { path: '/nieuwsbrief' },
    { isInBook: true, path: '/pakketten' },
    { isWithoutSlash: true, path: '/print' },
    { isInBook: true, path: '/product' },
    { isInBook: true, path: '/product-category' },
    { isInBook: true, path: '/product-tag' },
    { path: '/sitemap.xml' },
    { isWithoutSlash: true, path: '/staff' },
    { path: '/voorbeeld' },
    { path: '/voorraadmelding' },
    { path: '/winkelmail' },
    { isInBook: true, isWithoutSlash: true, path: '/wp-json' },
    { path: '/zoeken' },
];

const OWN_PATHS = SHOP_ADDRESSES.filter(({ isInBook }) => !isInBook).map(
    ({ path }) => path,
);
const PATHS_WITHOUT_SLASH = SHOP_ADDRESSES.filter(
    ({ isWithoutSlash }) => isWithoutSlash,
).map(({ path }) => path);
const FIRST_PARTS = new Set(
    SHOP_ADDRESSES.map(({ path }) => path.split('/')[1]),
);

function isBelow(path: string, parents: readonly string[]): boolean {
    return parents.some((parent) => isUnder(path, parent));
}

export function isShopAddress(firstPart: string): boolean {
    return FIRST_PARTS.has(firstPart);
}

export function isWithoutSlash(path: string): boolean {
    return isBelow(path, PATHS_WITHOUT_SLASH);
}

export function isOwnPath(path: string): boolean {
    return isBelow(path, OWN_PATHS);
}
