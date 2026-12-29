import { Id } from '@minomarkt/shared/shapes/basics';
import { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import { type DishInPackage, packageToOrder } from '~/features/dish';

import { pricedPackage } from './priced-package';

const ShownInCard = Dish.pick({
    address: true,
    localAddress: true,
    name: true,
    photo: true,
});

export const PackageCardFacts = Package.pick({
    address: true,
    id: true,
    localAddress: true,
    name: true,
    photo: true,
    savingCents: true,
    squarePhoto: true,
}).extend({
    packed: z.array(
        z.object({ dish: ShownInCard, id: Id, pieces: z.int().positive() }),
    ),
    priced: Package.pick({
        dishesCents: true,
        id: true,
        priceCents: true,
        requiredCents: true,
        savingCents: true,
    }),
    toOrder: Package.pick({
        address: true,
        available: true,
        id: true,
        priceCents: true,
    }).extend({ itemIds: z.array(Id), needsChoices: z.boolean() }),
});
export type PackageCardFacts = z.infer<typeof PackageCardFacts>;

export type PackedDish = DishInPackage & z.infer<typeof ShownInCard>;

export function packageCardFacts(
    offered: Package,
    dishes: readonly PackedDish[],
): PackageCardFacts {
    return PackageCardFacts.parse({
        ...offered,
        packed: offered.items
            .toSorted((one, other) => one.position - other.position)
            .flatMap(({ dishId, id, pieces }) => {
                const dish = dishes.find((known) => known.id === dishId);
                return dish ? [{ dish, id, pieces }] : [];
            }),
        priced: pricedPackage(offered),
        toOrder: packageToOrder(offered, dishes),
    });
}
