import type { MinoEventMap } from '~/scripts/utils';

import { Ga4Event, on, pushEcommerce } from '~/scripts/utils';

function lineValue(unitPrice: number, quantity: number): number {
    const { decimals } = window.MinoData.currency;

    return Number((unitPrice * quantity).toFixed(decimals));
}

function pushAddToCart({
    productId,
    quantity,
    name,
    unitPrice,
}: MinoEventMap['mino:cart:added']): void {
    if (!Number.isFinite(quantity) || quantity <= 0) {
        return;
    }

    pushEcommerce(Ga4Event.AddToCart, {
        value: lineValue(unitPrice, quantity),
        items: [
            {
                item_id: String(productId),
                item_name: name,
                price: unitPrice,
                quantity,
            },
        ],
    });
}

function pushRemoveFromCart({
    productId,
    quantity,
    name,
    unitPrice,
}: MinoEventMap['mino:cart:removed']): void {
    if (!Number.isFinite(quantity) || quantity <= 0) {
        return;
    }

    pushEcommerce(Ga4Event.RemoveFromCart, {
        value: lineValue(unitPrice, quantity),
        items: [
            {
                item_id: String(productId),
                item_name: name,
                price: unitPrice,
                quantity,
            },
        ],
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
on('mino:cart:removed', pushRemoveFromCart);

if (document.readyState !== 'loading') {
    viewCart();
} else {
    document.addEventListener('DOMContentLoaded', viewCart);
}
