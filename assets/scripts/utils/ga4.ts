import type { MinoAnalyticsItem } from '~/scripts/types';

export const Ga4Event = {
    AddToCart: 'add_to_cart',
    AddToWishlist: 'add_to_wishlist',
    CouponApplied: 'coupon_applied',
    CouponRejected: 'coupon_rejected',
    FilterMenu: 'filter_menu',
    Login: 'login',
    RemoveFromWishlist: 'remove_from_wishlist',
    ReviewSubmit: 'review_submit',
    Search: 'search',
    SelectPickupSlot: 'select_pickup_slot',
    SignUp: 'sign_up',
    AddPaymentInfo: 'add_payment_info',
    BeginCheckout: 'begin_checkout',
    CheckoutRejected: 'checkout_rejected',
    DeliveryClick: 'delivery_click',
    FormError: 'form_error',
    GenerateLead: 'generate_lead',
    RemoveFromCart: 'remove_from_cart',
    SelectItem: 'select_item',
    ViewCart: 'view_cart',
    ViewItem: 'view_item',
    ViewItemList: 'view_item_list',
    WebVital: 'web_vital',
} as const;

export type Ga4EventName = (typeof Ga4Event)[keyof typeof Ga4Event];

export interface Ga4Ecommerce {
    value?: number;
    items: MinoAnalyticsItem[];
    item_list_name?: string;
    payment_type?: string;
}

function isAnalyticsItem(value: unknown): value is MinoAnalyticsItem {
    if (typeof value !== 'object' || value === null) {
        return false;
    }

    return (
        typeof Reflect.get(value, 'item_id') === 'string' &&
        typeof Reflect.get(value, 'item_name') === 'string' &&
        typeof Reflect.get(value, 'price') === 'number' &&
        typeof Reflect.get(value, 'quantity') === 'number'
    );
}

const STATISTICS_REFUSED = 'cmplz_statistics=deny';

export function statisticsRefused(): boolean {
    return document.cookie
        .split(';')
        .some((cookie) => cookie.trim() === STATISTICS_REFUSED);
}

export function readAnalyticsItem(
    element: HTMLElement,
): MinoAnalyticsItem | null {
    const raw = element.dataset.minoAnalyticsItem;
    if (!raw) {
        return null;
    }

    try {
        const parsed: unknown = JSON.parse(raw);

        return isAnalyticsItem(parsed) ? parsed : null;
    } catch {
        return null;
    }
}

function dataLayer(): Array<Record<string, unknown>> {
    return (window.dataLayer ??= []);
}

export function pushEcommerce(
    event: Ga4EventName,
    ecommerce: Ga4Ecommerce,
): void {
    const layer = dataLayer();
    layer.push({ ecommerce: null });
    layer.push({
        event,
        ecommerce: { currency: window.MinoData.currency.code, ...ecommerce },
    });
}

export function pushEvent(
    event: Ga4EventName,
    parameters: Record<string, string | number>,
): void {
    dataLayer().push({ event, ...parameters });
}
