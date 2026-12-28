import type { DishCardNow } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import { replaceEqualDeep } from '@tanstack/react-query';

import { canBeOrdered } from '~/features/menu/availability-badge';
import { priceNow } from '~/features/menu/dish-price';

import type { CardDish } from './card-data';

export function cardDishWithNow(
    dish: CardDish,
    now: DishCardNow | null | undefined,
): CardDish {
    if (now === undefined) {
        return dish;
    }
    if (now === null) {
        return { ...dish, isInStock: false, isOrderable: false };
    }
    const priceCents = priceNow(now);
    const change = (priceCents ?? 0) - (dish.priceCents ?? 0);
    return replaceEqualDeep(dish, {
        ...dish,
        isInStock: now.availability !== DishAvailability.SoldOut,
        isOrderable: canBeOrdered(now),
        priceCents,
        sizes:
            priceCents === null
                ? []
                : dish.sizes.map((size) => ({
                      ...size,
                      priceCents: size.priceCents + change,
                  })),
        wasCents: now.offer?.wasCents ?? null,
    });
}
