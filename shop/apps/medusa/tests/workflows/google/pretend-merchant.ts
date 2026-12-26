import type { Dish } from '@minomarkt/shared/shapes/catalogue';

import { buildProduct } from '../../../src/workflows/google/build-product.ts';
import type { DishesForGoogle } from '../../../src/workflows/google/read-products.ts';
import { makeDish } from '../menu/examples.ts';

export const MERCHANT_SETTINGS = {
    merchantAccountId: '1',
    merchantDataSource: '7',
};

export function dishesFor(
    ids: readonly string[],
    {
        readAt = new Date(),
        values = {},
        withoutNumber = [],
    }: {
        readonly readAt?: Date;
        readonly values?: Readonly<Record<string, Partial<Dish>>>;
        readonly withoutNumber?: readonly string[];
    } = {},
): DishesForGoogle {
    return {
        dishes: new Map(
            ids.map((id) => {
                const googleId = withoutNumber.includes(id) ? null : id;
                const dish = makeDish(id, values[id]);
                return [
                    id,
                    {
                        build: () =>
                            buildProduct({
                                categories: [],
                                dish,
                                googleId,
                                now: readAt,
                                offers: [],
                                siteAddress: 'https://example.test',
                            }),
                        id,
                        name: dish.name,
                        offerId: googleId && `gla_${googleId}`,
                    },
                ];
            }),
        ),
        readAt,
    };
}
