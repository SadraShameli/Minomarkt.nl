import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';

import { buildProduct } from '~/workflows/google/build-product';
import type { DishesForGoogle } from '~/workflows/google/read-products';

export const MERCHANT_SETTINGS = {
    merchantAccountId: '1',
    merchantDataSource: '7',
};

export function dishesFor(
    ids: readonly string[],
    {
        readAt = new Date(),
        values = {},
    }: {
        readonly readAt?: Date;
        readonly values?: Readonly<Record<string, Partial<Dish>>>;
    } = {},
): DishesForGoogle {
    return {
        dishes: new Map(
            ids.map((id) => {
                const dish = makeDish(id, values[id]);
                return [
                    id,
                    {
                        build: () =>
                            buildProduct({
                                categories: [],
                                dish,
                                googleId: id,
                                now: readAt,
                                offers: [],
                                siteAddress: 'https://example.test',
                            }),
                        id,
                        name: dish.name,
                        offerId: `gla_${id}`,
                    },
                ];
            }),
        ),
        readAt,
    };
}
