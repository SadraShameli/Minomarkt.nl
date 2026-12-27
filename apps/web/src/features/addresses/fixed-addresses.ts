import { USUAL_ADDRESSES } from '~/components/frame/page-addresses';
import { isUnder } from '~/lib/paths';

const NEWS_FEED = '/feed/';
const SITEMAP = '/sitemap.xml';
const ARTICLES = '/kennisbank/';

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
    { path: '/bestelling-ontvangen' },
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
    { path: SITEMAP },
    { isWithoutSlash: true, path: '/staff' },
    { path: '/voorbeeld' },
    { path: '/voorraadmelding' },
    { path: '/winkelmail' },
    { isInBook: true, path: '/wp-admin' },
    { path: '/wp-content/uploads' },
    { isInBook: true, isWithoutSlash: true, path: '/wp-json' },
    { path: '/wp-json/mino/v1/newsletter/brevo' },
    { path: '/wp-json/mino/v1/print/connector' },
    { path: '/wp-json/mino/v1/telegram/webhook' },
    { path: '/wp-json/mollie/v1/webhook' },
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

const WORDPRESS_PATHS = [
    '/author',
    '/wp-admin',
    '/wp-content',
    '/wp-includes',
    '/wp-json',
    '/wp-login.php',
    '/xmlrpc.php',
] as const;

const PATHS_WITH_PAGES = [
    '/allergen',
    '/diet',
    '/ingredient',
    '/kennisbank',
    '/pakketten',
    '/product-category',
    '/product-tag',
    '/producten',
] as const;

const OLD_SITEMAPS: ReadonlySet<string> = new Set([
    '/mino_bundle-sitemap.xml',
    '/mino_knowledge_base-sitemap.xml',
    '/page-sitemap.xml',
    '/product-sitemap.xml',
    '/product_cat-sitemap.xml',
    '/product_tag-sitemap.xml',
]);

const ANY_FEED = /^\/.+\/feed\/$/;
const LATER_PAGE = /^(\/.*?)page\/(\d+)\/$/;
const TOPIC = /^\/kennisbank-onderwerp\/([^/]+)\/$/;
const BELOW_CATEGORY = /^\/product-category\/(?:[^/]+\/)+([^/]+)\/$/;
const WORDPRESS_NEWS = /^\/(?:category|tag)\/.+\/$/;
const DATE = /^\/\d{4}(?:\/\d{2}){0,2}\/$/;
const STANDARD_CATEGORY = '/product-category/uncategorized/';

export interface NewPlace {
    readonly parameters?: Readonly<Record<string, string>>;
    readonly path: string;
}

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

export function isWordPressPath(path: string): boolean {
    return isBelow(path, WORDPRESS_PATHS) && !isOwnPath(path);
}

export function newPlaceOf(path: string): NewPlace | null {
    if (OLD_SITEMAPS.has(path)) {
        return { path: SITEMAP };
    }
    if (ANY_FEED.test(path)) {
        return { path: NEWS_FEED };
    }
    const [, list, page] = LATER_PAGE.exec(path) ?? [];
    if (list !== undefined && page !== undefined) {
        return isBelow(list.slice(0, -1), PATHS_WITH_PAGES) && Number(page) > 1
            ? { parameters: { _paged: page }, path: list }
            : { path: list };
    }
    const topic = TOPIC.exec(path)?.[1];
    if (topic !== undefined) {
        return { parameters: { _kb_category: topic }, path: ARTICLES };
    }
    if (path === STANDARD_CATEGORY) {
        return { path: USUAL_ADDRESSES.order };
    }
    const category = BELOW_CATEGORY.exec(path)?.[1];
    if (category !== undefined) {
        return { path: `/product-category/${category}/` };
    }
    return WORDPRESS_NEWS.test(path) || DATE.test(path)
        ? { path: ARTICLES }
        : null;
}
