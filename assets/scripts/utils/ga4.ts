import type { MinoAnalyticsItem } from '~/scripts/types';

export const Ga4Event = {
    AddToCart: 'add_to_cart',
    AddPaymentInfo: 'add_payment_info',
    BeginCheckout: 'begin_checkout',
    CheckoutRejected: 'checkout_rejected',
    DeliveryClick: 'delivery_click',
    ViewItem: 'view_item',
} as const;

export type Ga4EventName = (typeof Ga4Event)[keyof typeof Ga4Event];

export interface Ga4Ecommerce {
    value: number;
    items: MinoAnalyticsItem[];
    payment_type?: string;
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
    parameters: Record<string, string>,
): void {
    dataLayer().push({ event, ...parameters });
}
