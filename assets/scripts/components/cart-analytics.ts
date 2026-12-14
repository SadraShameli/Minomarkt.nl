import type { MinoAnalyticsItem } from '~/scripts/types';
import type { MinoEventMap } from '~/scripts/utils';

import { Ga4Event, on, pushEcommerce } from '~/scripts/utils';

function lineValue(unitPrice: number, quantity: number): number {
    const { decimals } = window.MinoData.currency;

    return Number((unitPrice * quantity).toFixed(decimals));
}

function pushLine(
    event: typeof Ga4Event.AddToCart | typeof Ga4Event.RemoveFromCart,
    item: MinoAnalyticsItem,
): void {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
        return;
    }

    pushEcommerce(event, {
        value: lineValue(item.price, item.quantity),
        items: [item],
    });
}

function pushAddToCart({
    productId,
    quantity,
    name,
    unitPrice,
}: MinoEventMap['mino:cart:added']): void {
    pushLine(Ga4Event.AddToCart, {
        item_id: String(productId),
        item_name: name,
        price: unitPrice,
        quantity,
    });
}

function viewCart(): void {
    const { cart } = window.MinoData.analytics;
    if (cart === null) {
        return;
    }

    pushEcommerce(Ga4Event.ViewCart, cart);
}

on('mino:cart:added', pushAddToCart);
on('mino:bundle:added', ({ item }) => pushLine(Ga4Event.AddToCart, item));
on('mino:cart:removed', ({ item }) => pushLine(Ga4Event.RemoveFromCart, item));

if (document.readyState !== 'loading') {
    viewCart();
} else {
    document.addEventListener('DOMContentLoaded', viewCart);
}
