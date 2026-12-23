export interface MinoCurrency {
    code: string;
    symbol: string;
    position: string;
    decimals: number;
    decimalSep: string;
    thousandSep: string;
}

export interface MinoCartSummary {
    count: number;
    totalHtml: string;
}

export interface MinoNonces {
    mino: string;
    wcStore: string;
}

export interface MinoI18n {
    addToCart: string;
    added: string;
    remove: string;
    cartUpdated: string;
    error: string;
    loading: string;
    outOfStock: string;
    lowStock: string;
    inStock: string;
    searchPlaceholder: string;
    searchNoResults: string;
    wishlistAdded: string;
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

export interface MinoAnalytics {
    viewedItem: MinoAnalyticsItem | null;
    checkout: MinoAnalyticsBasket | null;
    cart: MinoAnalyticsBasket | null;
    deliveryHost: string | null;
}

export interface MinoConsent {
    cookie: string;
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
    isShoppingEnabled: boolean;
    cart: MinoCartSummary;
    wishlistIds: number[];
    recentlyViewedIds: number[];
    userAllergenIds: number[];
    allergenNames: Record<string, string>;
    i18n: MinoI18n;
    analytics: MinoAnalytics;
    consent: MinoConsent;
}

declare global {
    interface Window {
        MinoData: MinoData;
        dataLayer?: Array<Record<string, unknown>>;
    }
}

export {};
