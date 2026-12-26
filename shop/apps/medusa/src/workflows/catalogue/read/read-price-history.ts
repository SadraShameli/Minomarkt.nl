import type { MedusaContainer } from '@medusajs/framework/types';
import { Id } from '@minomarkt/shared/shapes/basics';
import { z } from 'zod';

import { DISH_MODULE } from '../../../modules/dish/index.ts';
import type { DishService } from '../../../modules/dish/service.ts';
import { readOffersInLists } from '../offer-rows.ts';
import { readDishesOfVariants } from '../offer-rules.ts';
import type { DishPriceHistory } from '../offer-shapes.ts';
import { inWrittenOrder } from '../write-price-change.ts';

export const PriceHistoryQuestion = z.object({ list: Id });

export async function readPriceHistory(
    scope: MedusaContainer,
    listId: string,
): Promise<DishPriceHistory[]> {
    const offers = await readOffersInLists(scope, [listId]);
    const dishes = await readDishesOfVariants(
        scope,
        offers.map(({ variantId }) => variantId),
    );
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listPriceChanges({ variant_id: [...dishes.keys()] });
    return [...dishes]
        .map(([variantId, dish]) => ({
            dish,
            prices: rows
                .filter((row) => row.variant_id === variantId)
                .toSorted((one, other) => inWrittenOrder(other, one))
                .map((row) => ({
                    from: row.valid_from.toISOString(),
                    id: row.id,
                    offerCents: row.offer_cents,
                    priceCents: row.price_cents,
                    to: row.valid_to?.toISOString() ?? null,
                })),
        }))
        .toSorted((one, other) =>
            one.dish.name.localeCompare(other.dish.name, 'nl'),
        );
}
