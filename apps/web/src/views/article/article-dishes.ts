import { splitLocale } from '@minomarkt/shared/locale-path';
import { isPlacedAt, type Placed } from '@minomarkt/shared/placed';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';

import { ShownDish } from '~/features/menu/shown-dish';
import { folders } from '~/lib/routes';
import type { TextView } from '~/server/content-view';

const MOST_DISHES = 4;
const ANY_SITE = 'https://shop.example.test';
const DISH_LINK = new RegExp(`${folders.dish}/([^/]+)/?$`);
const CATEGORY_LINK = new RegExp(`${folders.category}/([^/]+)/?$`);
const NOT_THERE: ReadonlySet<DishAvailability> = new Set([
    DishAvailability.NoPrice,
    DishAvailability.SoldOut,
]);

type LinkedMenu = Pick<Menu, 'categories' | 'dishes'>;

function pathsIn(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value.flatMap(pathsIn);
    }
    if (typeof value !== 'object' || value === null) {
        return [];
    }
    return Object.entries(value).flatMap(([name, held]) => {
        if (typeof held !== 'string') {
            return pathsIn(held);
        }
        const path =
            name === 'url' || name === 'address'
                ? URL.parse(held, ANY_SITE)?.pathname
                : undefined;
        return path === undefined ? [] : [splitLocale(path).pathname];
    });
}

function linkedIds(
    paths: readonly string[],
    link: RegExp,
    items: readonly (Placed & { readonly id: string })[],
): string[] {
    const ids = paths.flatMap((path) => {
        const name = link.exec(path)?.[1];
        if (name === undefined) {
            return [];
        }
        const item = items.find((one) => isPlacedAt(one, name));
        return item === undefined ? [] : [item.id];
    });
    return [...new Set(ids)];
}

function inTurn(lists: readonly (readonly string[])[]): string[] {
    const longest = Math.max(0, ...lists.map(({ length }) => length));
    return Array.from({ length: longest }, (_, place) =>
        lists.flatMap((list) => list[place] ?? []),
    ).flat();
}

export function articleDishes(
    text: TextView | null,
    { categories, dishes }: LinkedMenu,
): readonly ShownDish[] {
    const paths = pathsIn(text);
    const linked = linkedIds(paths, DISH_LINK, dishes);
    const bestSold = linkedIds(paths, CATEGORY_LINK, categories).map((id) =>
        (
            categories.find((category) => category.id === id)
                ?.bestSoldDishIds ?? []
        ).filter((dishId) => !linked.includes(dishId)),
    );
    return [...new Set([...linked, ...inTurn(bestSold)])]
        .flatMap((id) => dishes.filter((dish) => dish.id === id))
        .filter(
            ({ availability, hiddenFromList }) =>
                !hiddenFromList && !NOT_THERE.has(availability),
        )
        .slice(0, MOST_DISHES)
        .map((dish) => ShownDish.parse(dish));
}
