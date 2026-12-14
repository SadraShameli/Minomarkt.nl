import type { MinoAnalyticsItem } from '~/scripts/types';

import {
    Ga4Event,
    on,
    pushEcommerce,
    readAnalyticsItem,
} from '~/scripts/utils';

enum WishlistSelector {
    Card = '[data-mino-analytics-list]',
}

function findItem(productId: number): MinoAnalyticsItem | null {
    const { viewedItem } = window.MinoData.analytics;
    if (viewedItem !== null && Number(viewedItem.item_id) === productId) {
        return viewedItem;
    }

    for (const element of document.querySelectorAll<HTMLElement>(
        WishlistSelector.Card,
    )) {
        const item = readAnalyticsItem(element);
        if (item !== null && Number(item.item_id) === productId) {
            return { ...item, quantity: 1 };
        }
    }

    return null;
}

function report(
    event: typeof Ga4Event.AddToWishlist | typeof Ga4Event.RemoveFromWishlist,
    productId: number,
): void {
    const item = findItem(productId);
    if (item === null) {
        return;
    }

    pushEcommerce(event, { value: item.price, items: [item] });
}

on('mino:wishlist:added', ({ productId }) =>
    report(Ga4Event.AddToWishlist, productId),
);
on('mino:wishlist:removed', ({ productId }) =>
    report(Ga4Event.RemoveFromWishlist, productId),
);
