import { mustChoose } from '@minomarkt/shared/choices/must-choose';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';

export type DishInPackage = Pick<Dish, 'choiceGroups' | 'id'>;

export interface PackageToOrder extends Pick<
    Package,
    'address' | 'available' | 'id' | 'priceCents'
> {
    readonly itemIds: readonly Id[];
    readonly needsChoices: boolean;
}

export function packageToOrder(
    {
        address,
        available,
        id,
        items,
        priceCents,
    }: Pick<Package, 'address' | 'available' | 'id' | 'items' | 'priceCents'>,
    dishes: readonly DishInPackage[],
): PackageToOrder {
    return {
        address,
        available,
        id,
        itemIds: items.map((item) => item.id),
        needsChoices: dishes.some(
            (dish) =>
                mustChoose(dish) &&
                items.some(({ dishId }) => dishId === dish.id),
        ),
        priceCents,
    };
}
