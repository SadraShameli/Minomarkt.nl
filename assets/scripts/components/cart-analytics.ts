import type { MinoEventMap } from '~/scripts/utils';

import { Ga4Event, on, pushEcommerce } from '~/scripts/utils';

function pushAddToCart({
    productId,
    quantity,
    name,
    unitPrice,
}: MinoEventMap['mino:cart:added']): void {
    if (!Number.isFinite(quantity) || quantity <= 0) {
        return;
    }

    const { decimals } = window.MinoData.currency;
    pushEcommerce(Ga4Event.AddToCart, {
        value: Number((unitPrice * quantity).toFixed(decimals)),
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

on('mino:cart:added', pushAddToCart);
