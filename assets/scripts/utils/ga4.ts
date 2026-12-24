import type { MinoAnalyticsBasket, MinoAnalyticsItem } from '~/scripts/types';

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

type Ga4EventName = (typeof Ga4Event)[keyof typeof Ga4Event];

interface Ga4Ecommerce {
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

function isAnalyticsBasket(value: unknown): value is MinoAnalyticsBasket {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    const items: unknown = Reflect.get(value, 'items');

    return (
        typeof Reflect.get(value, 'value') === 'number' &&
        Array.isArray(items) &&
        items.every(isAnalyticsItem)
    );
}

function parse(raw: string | undefined): unknown {
    try {
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function readAnalyticsItem(
    element: HTMLElement,
): MinoAnalyticsItem | null {
    const item = parse(element.dataset.minoAnalyticsItem);

    return isAnalyticsItem(item) ? item : null;
}

export function readAnalyticsBasket(
    element: HTMLElement,
): MinoAnalyticsBasket | null {
    const basket = parse(element.dataset.minoAnalyticsBasket);

    return isAnalyticsBasket(basket) ? basket : null;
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
