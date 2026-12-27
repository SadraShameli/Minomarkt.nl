const NEWS_FEED = '/feed/';
const SITEMAP = '/sitemap.xml';
const ARTICLES = '/kennisbank/';
const ORDER_PAGE = '/producten/';

const OWN_PATHS = [
    '/.well-known',
    '/_next',
    '/account',
    '/admin',
    '/afmelden',
    '/afrekenen',
    '/api',
    '/bestelling-ontvangen',
    '/feed',
    '/internal',
    '/mail',
    '/menu-bestanden',
    '/mijn-gegevens',
    '/nieuwsbrief',
    '/onderdelen',
    '/print',
    SITEMAP,
    '/staff',
    '/voorbeeld',
    '/voorraadmelding',
    '/winkelmail',
    '/wp-admin/admin-post.php',
    '/wp-content/uploads',
    '/wp-json/mino/v1/newsletter/brevo',
    '/wp-json/mino/v1/print/connector',
    '/wp-json/mino/v1/telegram/webhook',
    '/wp-json/mollie/v1/webhook',
    '/zoeken',
] as const;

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
    return parents.some(
        (parent) => path === parent || path.startsWith(`${parent}/`),
    );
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
        return { path: ORDER_PAGE };
    }
    const category = BELOW_CATEGORY.exec(path)?.[1];
    if (category !== undefined) {
        return { path: `/product-category/${category}/` };
    }
    return WORDPRESS_NEWS.test(path) || DATE.test(path)
        ? { path: ARTICLES }
        : null;
}
