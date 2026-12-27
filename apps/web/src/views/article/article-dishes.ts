import { splitLocale } from '@minomarkt/shared/locale-path';
import { isPlacedAt, type Placed } from '@minomarkt/shared/placed';
import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';

import { ShopItemKind } from '~/content/fields/shop-items';
import { ShownDish } from '~/features/menu/shown-dish';
import { folders } from '~/lib/routes';
import type { TextView } from '~/server/content-view';
import type { RedirectView } from '~/server/content/redirects';

const MOST_DISHES = 4;
const ANY_SITE = 'https://shop.example.test';
const DISH_LINK = new RegExp(`${folders.dish}/([^/]+)/?$`);
const CATEGORY_LINK = new RegExp(`${folders.category}/(?:[^/]+/)*?([^/]+)/?$`);
const NOT_THERE: ReadonlySet<DishAvailability> = new Set([
    DishAvailability.NoPrice,
    DishAvailability.SoldOut,
]);

type LinkedKind = typeof ShopItemKind.Category | typeof ShopItemKind.Dish;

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
    kind: LinkedKind,
    items: readonly (Placed & { readonly id: string })[],
    redirects: readonly RedirectView[],
): string[] {
    const ids = paths.flatMap((path) => {
        const name = link.exec(path)?.[1];
        if (name === undefined) {
            return [];
        }
        const now = items.find((item) => isPlacedAt(item, name));
        if (now !== undefined) {
            return [now.id];
        }
        const former = redirects.find(
            ({ from }) => link.exec(from)?.[1] === name,
        );
        return former?.goal.type === 'shop' && former.goal.kind === kind
            ? [former.goal.id]
            : [];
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
    redirects: readonly RedirectView[],
): readonly ShownDish[] {
    const paths = pathsIn(text);
    const linked = linkedIds(
        paths,
        DISH_LINK,
        ShopItemKind.Dish,
        dishes,
        redirects,
    );
    const bestSold = linkedIds(
        paths,
        CATEGORY_LINK,
        ShopItemKind.Category,
        categories,
        redirects,
    ).map((id) =>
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
