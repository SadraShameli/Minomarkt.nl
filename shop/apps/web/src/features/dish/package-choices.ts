import type { Dish, Package } from '@minomarkt/shared/shapes/catalogue';

export type DishInPackage = Pick<Dish, 'choiceGroups' | 'id'>;

export function mustChoose({
    choiceGroups,
}: Pick<Dish, 'choiceGroups'>): boolean {
    return choiceGroups.some(({ required }) => required);
}

export function packageNeedsChoices(
    { items }: Pick<Package, 'items'>,
    dishes: readonly DishInPackage[],
): boolean {
    return dishes.some(
        (dish) =>
            mustChoose(dish) && items.some(({ dishId }) => dishId === dish.id),
    );
}
