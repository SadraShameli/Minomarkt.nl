import { DeviceType, PageType } from '@minomarkt/shared/shapes/measuring';

export const PAGE_TYPE_MARK = 'data-page-type';
export const DELIVERY_PLACE_MARK = 'data-delivery-place';

const PAGE_WITH_TYPE = `[${PAGE_TYPE_MARK}]`;
const SEARCH_WORD = 's';
const WIDEST_MOBILE = '(width < 768px)';
const WIDEST_TABLET = '(width < 992px)';

const PAGE_TYPES = new Map<string, PageType>([
    ['', PageType.Home],
    ['account', PageType.Account],
    ['afrekenen', PageType.Checkout],
    ['allergen', PageType.Catalogue],
    ['cart', PageType.Cart],
    ['catering', PageType.Form],
    ['contact', PageType.Form],
    ['diet', PageType.Catalogue],
    ['ingredient', PageType.Catalogue],
    ['kennisbank', PageType.KnowledgeBase],
    ['menu', PageType.Menu],
    ['menu-tv', PageType.MenuTv],
    ['pakketten', PageType.Bundles],
    ['product', PageType.Product],
    ['product-category', PageType.Catalogue],
    ['product-tag', PageType.Catalogue],
    ['producten', PageType.Catalogue],
    ['welkom', PageType.WelcomeOffer],
    ['zoeken', PageType.Search],
]);

const TYPES_BELOW = new Map<string, PageType>([
    ['kennisbank', PageType.Article],
    ['pakketten', PageType.Bundle],
]);

export function pageTypeOf(address: string): PageType {
    const { pathname, searchParams } = new URL(address);
    const [first = '', second] = pathname.split('/').filter(Boolean);
    if (first === '' && searchParams.has(SEARCH_WORD)) {
        return PageType.Search;
    }
    const below = second === undefined ? undefined : TYPES_BELOW.get(first);
    return below ?? PAGE_TYPES.get(first) ?? PageType.Page;
}

export function currentPageType(): PageType {
    const mark = document
        .querySelector(PAGE_WITH_TYPE)
        ?.getAttribute(PAGE_TYPE_MARK);
    return (
        Object.values(PageType).find((type) => type === mark) ??
        pageTypeOf(window.location.href)
    );
}

export function currentDeviceType(): DeviceType {
    if (window.matchMedia(WIDEST_MOBILE).matches) {
        return DeviceType.Mobile;
    }
    return window.matchMedia(WIDEST_TABLET).matches
        ? DeviceType.Tablet
        : DeviceType.Desktop;
}
