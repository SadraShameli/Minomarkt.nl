import {
    type Category,
    DishCard,
} from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { isOrderable } from '../menu/dish-state.ts';
import type { CardDish } from '../menu/read-catalogue.ts';

const MOST_EXTRAS = 6;

const ExtraKind = {
    Ayran: 'ayran',
    Cola: 'cola',
    Drink: 'drink',
    Baklava: 'baklava',
    Dessert: 'dessert',
} as const;

type ExtraKind = (typeof ExtraKind)[keyof typeof ExtraKind];

export interface MenuForExtras {
    readonly categories: readonly Pick<Category, 'id' | 'kind'>[];
    readonly dishes: readonly CardDish[];
}

function drinkKind(address: string): ExtraKind {
    if (address.includes(ExtraKind.Ayran)) {
        return ExtraKind.Ayran;
    }
    return address.startsWith('coca-cola') ? ExtraKind.Cola : ExtraKind.Drink;
}

function extraKindOf(
    { address, categoryIds }: CardDish,
    kinds: ReadonlyMap<string, CategoryKind | null>,
): ExtraKind | null {
    const own = categoryIds.map((id) => kinds.get(id));
    if (own.includes(CategoryKind.Drinks)) {
        return drinkKind(address);
    }
    if (!own.includes(CategoryKind.Desserts)) {
        return null;
    }
    return address.includes(ExtraKind.Baklava)
        ? ExtraKind.Baklava
        : ExtraKind.Dessert;
}

function drinksAndDesserts({
    categories,
    dishes,
}: MenuForExtras): CardDish[] {
    const kinds = new Map(categories.map(({ id, kind }) => [id, kind]));
    const perKind = Map.groupBy(dishes, (dish) => extraKindOf(dish, kinds));
    perKind.delete(null);
    const rows = [...perKind.values()];
    const turns = Math.max(0, ...rows.map(({ length }) => length));
    return Array.from({ length: turns }, (_, turn) =>
        rows.flatMap((row) => row[turn] ?? []),
    ).flat();
}

export function readExtras(
    dishIdsInCart: readonly string[],
    { categories, dishes }: MenuForExtras,
): DishCard[] {
    if (dishIdsInCart.length === 0) {
        return [];
    }
    const inCart = new Set(dishIdsInCart);
    const shown = new Map(
        dishes
            .filter(
                (dish) =>
                    !inCart.has(dish.id) &&
                    !dish.hiddenFromList &&
                    dish.photo !== null &&
                    isOrderable(dish),
            )
            .map((dish) => [dish.id, dish]),
    );
    const linked = [...inCart].flatMap(
        (id) => dishes.find((dish) => dish.id === id)?.extraDishIds ?? [],
    );
    const inTurn = drinksAndDesserts({
        categories,
        dishes: dishes.filter(({ photo }) => photo !== null),
    });
    return [...new Set([...linked, ...inTurn.map(({ id }) => id)])]
        .flatMap((id) => shown.get(id) ?? [])
        .slice(0, MOST_EXTRAS)
        .map((dish) => DishCard.parse(dish));
}
