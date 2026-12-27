import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { isOrderable } from './dish-state.ts';

export const LONGEST_ROW = 6;

const { Desserts, Drinks, Salads } = CategoryKind;

function companionsOf(kind: CategoryKind): readonly CategoryKind[] {
    switch (kind) {
        case Drinks: {
            return [];
        }
        case Desserts: {
            return [Drinks];
        }
        case Salads: {
            return [Drinks, Desserts];
        }
        default: {
            return [Drinks, Salads, Desserts];
        }
    }
}

function inTurn(rows: readonly (readonly Dish[])[]): Dish[] {
    const turns = Math.max(0, ...rows.map(({ length }) => length));
    return Array.from({ length: turns }, (_, turn) =>
        rows.flatMap((row) => row[turn] ?? []),
    ).flat();
}

export function relatedDishes(
    dish: Dish,
    dishes: readonly Dish[],
    categories: readonly Category[],
): Dish[] {
    const kinds = new Map(categories.map(({ id, kind }) => [id, kind]));
    const kindOf = ({ categoryIds }: Dish): CategoryKind | null =>
        kinds.get(categoryIds[0] ?? '') ?? null;
    const kind = kindOf(dish);
    if (kind === null) {
        return [];
    }
    const place = dishes.findIndex(({ id }) => id === dish.id);
    const isShown = (other: Dish): boolean =>
        other.id !== dish.id && !other.hiddenFromList && isOrderable(other);
    const next = [
        ...dishes.slice(place + 1),
        ...dishes.slice(0, Math.max(0, place)),
    ].filter((other) => isShown(other) && kindOf(other) === kind);
    const companions = companionsOf(kind).map((companion) =>
        dishes.filter((other) => isShown(other) && kindOf(other) === companion),
    );
    return [...next, ...inTurn(companions)].slice(0, LONGEST_ROW);
}
