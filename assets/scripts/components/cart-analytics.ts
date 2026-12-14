import type { CartResponse, MinoAnalyticsItem } from '~/scripts/types';
import type { MinoEventMap } from '~/scripts/utils';

import {
    Ga4Event,
    on,
    pushEcommerce,
    readAnalyticsItem,
} from '~/scripts/utils';

enum CartLine {
    Row = '[data-mino-cart-line-key]',
}

let lines: Map<string, MinoAnalyticsItem> | null = null;

function lineValue(unitPrice: number, quantity: number): number {
    const { decimals } = window.MinoData.currency;

    return Number((unitPrice * quantity).toFixed(decimals));
}

function pushLine(
    event: typeof Ga4Event.AddToCart | typeof Ga4Event.RemoveFromCart,
    item: MinoAnalyticsItem,
    quantity: number,
): void {
    if (!Number.isFinite(quantity) || quantity <= 0) {
        return;
    }

    pushEcommerce(event, {
        value: lineValue(item.price, quantity),
        items: [{ ...item, quantity }],
    });
}

function pushAddToCart({
    productId,
    quantity,
    name,
    unitPrice,
}: MinoEventMap['mino:cart:added']): void {
    pushLine(
        Ga4Event.AddToCart,
        {
            item_id: String(productId),
            item_name: name,
            price: unitPrice,
            quantity,
        },
        quantity,
    );
}

function pageLines(): Map<string, MinoAnalyticsItem> | null {
    const rows = document.querySelectorAll<HTMLElement>(CartLine.Row);
    if (rows.length === 0) {
        return null;
    }

    const result = new Map<string, MinoAnalyticsItem>();
    rows.forEach((row) => {
        const item = readAnalyticsItem(row);
        const key = row.dataset.minoCartLineKey;
        if (item !== null && key) {
            result.set(key, item);
        }
    });

    return result;
}

function responseLines(response: CartResponse): Map<string, MinoAnalyticsItem> {
    const result = new Map<string, MinoAnalyticsItem>();
    response.items.forEach((line) => {
        if (line.qty !== undefined) {
            result.set(line.key, {
                item_id: String(line.productId),
                item_name: line.name ?? '',
                price: line.unitPrice,
                quantity: line.qty,
            });
        }
    });

    return result;
}

function reconcile(response: CartResponse): void {
    const next = responseLines(response);
    if (response.addedItemKey) {
        lines = new Map([...(lines ?? []), ...next]);

        return;
    }

    const previous = lines;
    lines = next;
    if (previous === null) {
        return;
    }

    previous.forEach((before, key) => {
        const delta = (next.get(key)?.quantity ?? 0) - before.quantity;
        const item = next.get(key) ?? before;
        if (delta < 0) {
            pushLine(Ga4Event.RemoveFromCart, item, -delta);
        } else if (delta > 0) {
            pushLine(Ga4Event.AddToCart, item, delta);
        }
    });
}

function viewCart(): void {
    const { cart } = window.MinoData.analytics;
    lines = pageLines();
    if (cart === null) {
        return;
    }

    pushEcommerce(Ga4Event.ViewCart, cart);
}

on('mino:cart:added', pushAddToCart);
on('mino:cart:responded', reconcile);

if (document.readyState !== 'loading') {
    viewCart();
} else {
    document.addEventListener('DOMContentLoaded', viewCart);
}
