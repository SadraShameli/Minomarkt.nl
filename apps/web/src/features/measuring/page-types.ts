import { splitLocale } from '@minomarkt/shared/locale-path';
import { DeviceType, PageType } from '@minomarkt/shared/shapes/measuring';

import { USUAL_ADDRESSES } from '~/content/utilities/usual-addresses';
import { folders, routes } from '~/lib/routes';

const PAGE_TYPE_MARK = 'data-page-type';
export const DELIVERY_PLACE_MARK = 'data-delivery-place';

const PAGE_WITH_TYPE = `[${PAGE_TYPE_MARK}]`;
const SEARCH_WORD = 's';
const WIDEST_MOBILE = '(width < 768px)';
const WIDEST_TABLET = '(width < 992px)';

const PAGE_TYPES = new Map<string, PageType>([
    [routes.account.index, PageType.Account],
    [routes.cart, PageType.Cart],
    [routes.checkout.index, PageType.Checkout],
    [routes.packages, PageType.Bundles],
    [routes.searchPage, PageType.Search],
    [`${folders.allergen}/`, PageType.Catalogue],
    [`${folders.category}/`, PageType.Catalogue],
    [`${folders.diet}/`, PageType.Catalogue],
    [`${folders.dish}/`, PageType.Product],
    [`${folders.ingredient}/`, PageType.Catalogue],
    [`${folders.tag}/`, PageType.Catalogue],
    [USUAL_ADDRESSES.articles, PageType.KnowledgeBase],
    [USUAL_ADDRESSES.catering, PageType.Form],
    [USUAL_ADDRESSES.contact, PageType.Form],
    [USUAL_ADDRESSES.menu, PageType.Menu],
    [USUAL_ADDRESSES.order, PageType.Catalogue],
    [USUAL_ADDRESSES.welcome, PageType.WelcomeOffer],
    ['/menu-tv/', PageType.MenuTv],
]);

const TYPES_BELOW = new Map<string, PageType>([
    [`${folders.article}/`, PageType.Article],
    [routes.packages, PageType.Bundle],
]);

export function pageTypeOf(address: string): PageType {
    const { pathname, searchParams } = new URL(address);
    const [first, second] = splitLocale(pathname)
        .pathname.split('/')
        .filter(Boolean);
    if (first === undefined) {
        return searchParams.has(SEARCH_WORD) ? PageType.Search : PageType.Home;
    }
    const start = `/${first}/`;
    const below = second === undefined ? undefined : TYPES_BELOW.get(start);
    return below ?? PAGE_TYPES.get(start) ?? PageType.Page;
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
