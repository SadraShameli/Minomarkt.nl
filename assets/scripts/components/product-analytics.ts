import type { MinoEventMap } from '~/scripts/utils';

import { Ga4Event, on, pushEcommerce, pushEvent } from '~/scripts/utils';

function pushViewItem({
    productId,
    name,
    unitPrice,
}: MinoEventMap['mino:product:viewed']): void {
    pushEcommerce(Ga4Event.ViewItem, {
        value: unitPrice,
        items: [
            {
                item_id: String(productId),
                item_name: name,
                price: unitPrice,
                quantity: 1,
            },
        ],
    });
}

function viewPageItem(): void {
    const item = window.MinoData.analytics.viewedItem;
    if (item === null) {
        return;
    }

    pushViewItem({
        productId: Number(item.item_id),
        name: item.item_name,
        unitPrice: item.price,
    });
}

on('mino:product:viewed', pushViewItem);

document.addEventListener('submit', (event) => {
    const target = event.target;
    if (
        target instanceof HTMLFormElement &&
        target.matches('.mino-product-reviews__form')
    ) {
        pushEvent(Ga4Event.ReviewSubmit, {});
    }
});

if (document.readyState !== 'loading') {
    viewPageItem();
} else {
    document.addEventListener('DOMContentLoaded', viewPageItem);
}
