interface MinoCurrency {
    code: string;
    symbol: string;
    position: string;
    decimals: number;
    decimalSep: string;
    thousandSep: string;
}

interface MinoNonces {
    mino: string;
}

interface MinoI18n {
    cartAdded: string;
    cartUpdated: string;
    couponMissing: string;
    error: string;
    optionAllergens: string;
    optionMissing: string;
    optionTooFewMany: string;
    optionTooFewOne: string;
    optionTooManyMany: string;
    optionTooManyOne: string;
    wishlistAdded: string;
    wishlistLogin: string;
    wishlistRemoved: string;
}

export interface MinoAnalyticsItem {
    item_id: string;
    item_name: string;
    price: number;
    quantity: number;
    index?: number;
    item_list_name?: string;
}

export interface MinoAnalyticsBasket {
    value: number;
    items: MinoAnalyticsItem[];
}

interface MinoAnalytics {
    viewedItem: MinoAnalyticsItem | null;
    checkout: MinoAnalyticsBasket | null;
    cart: MinoAnalyticsBasket | null;
    reordered: MinoAnalyticsBasket | null;
    deliveryHost: string | null;
    isMeasuring: boolean;
}

interface MinoConsent {
    cookie: string;
    mapCookie: string;
    earlierRefusal: string;
    version: string;
    separator: string;
}

export interface MinoData {
    ajaxUrl: string;
    restRoot: string;
    nonces: MinoNonces;
    locale: string;
    pageType: string;
    currency: MinoCurrency;
    wishlistIds: number[];
    userAllergenIds: number[];
    allergenNames: Record<string, string>;
    i18n: MinoI18n;
    analytics: MinoAnalytics;
    consent: MinoConsent;
}

interface MinoTags {
    hasSecretAddress: boolean;
    changeAddress: (
        method: 'pushState' | 'replaceState',
        state: unknown,
        url: string,
    ) => void;
}

declare global {
    interface Window {
        MinoData: MinoData;
        dataLayer?: Array<Record<string, unknown>>;
        minoTags?: MinoTags;
    }
}

export {};
