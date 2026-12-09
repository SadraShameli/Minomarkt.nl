import type { MinoEventMap } from '~/scripts/utils';

import { on } from '~/scripts/utils';

const Ga4Event = {
    AddToCart: 'add_to_cart',
} as const;

interface Ga4Item {
    item_id: string;
    item_name: string;
    price: number;
    quantity: number;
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

    const { currency } = window.MinoData;
    const item: Ga4Item = {
        item_id: String(productId),
        item_name: name,
        price: unitPrice,
        quantity,
    };

    const dataLayer = (window.dataLayer ??= []);
    dataLayer.push({ ecommerce: null });
    dataLayer.push({
        event: Ga4Event.AddToCart,
        ecommerce: {
            currency: currency.code,
            value: Number((unitPrice * quantity).toFixed(currency.decimals)),
            items: [item],
        },
    });
}

on('mino:cart:added', pushAddToCart);
