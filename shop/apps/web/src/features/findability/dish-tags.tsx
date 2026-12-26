import { toEuros } from '@minomarkt/money';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';

import {
    lowestPrice,
    OfferState,
    stateOfDish,
} from './structured-data/offer';
import { CURRENCY } from './structured-data/shop-facts';

const STATE_WORDS: Readonly<Record<OfferState, string>> = {
    [OfferState.InStock]: 'instock',
    [OfferState.OutOfStock]: 'outofstock',
    [OfferState.PreOrder]: 'preorder',
};

export function DishTags({ dish }: { readonly dish: Dish }) {
    const priceCents = lowestPrice(dish);
    return (
        <>
            <meta content="product" property="og:type" />
            {priceCents !== null && (
                <>
                    <meta
                        content={STATE_WORDS[stateOfDish(dish.availability)]}
                        property="og:availability"
                    />
                    <meta
                        content={toEuros(priceCents)}
                        property="og:price:amount"
                    />
                    <meta content={CURRENCY} property="og:price:currency" />
                </>
            )}
        </>
    );
}
