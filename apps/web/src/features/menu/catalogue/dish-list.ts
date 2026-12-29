import { Dish, DishCard } from '@minomarkt/shared/shapes/catalogue';
import { Term } from '@minomarkt/shared/shapes/choices';
import * as z from 'zod';

import { ShownDish, ShownTerm } from '~/features/menu/shown-dish';

export const DishInList = ShownDish.extend({
    categoryIds: DishCard.shape.categoryIds,
    tags: z.array(Dish.shape.tags.element.pick({ address: true })),
    terms: z.array(ShownTerm.extend({ address: Term.shape.address })),
});
export type DishInList = z.infer<typeof DishInList>;

export const DishList = z.object({ dishes: z.array(DishInList) });
export type DishList = z.infer<typeof DishList>;
