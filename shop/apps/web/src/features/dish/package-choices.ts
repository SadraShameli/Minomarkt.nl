import { mustChoose } from '@minomarkt/shared/choices/must-choose';
import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';

export type DishInPackage = Pick<Dish, 'choiceGroups' | 'id'>;

export function packageNeedsChoices(
    { items }: Pick<Package, 'items'>,
    dishes: readonly DishInPackage[],
): boolean {
    return dishes.some(
        (dish) =>
            mustChoose(dish) && items.some(({ dishId }) => dishId === dish.id),
    );
}
