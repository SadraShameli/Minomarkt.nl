import type { Id } from '@minomarkt/shared/shapes/basics';
import {
    type Category,
    type Dish,
    DishCard,
    type Menu,
    type Photo,
} from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    CategoryPlace,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';

import type { Translator } from '~/lib/i18n/translator';

const MOST_DISHES = 6;
const FAVOURITES = { address: null, key: 'favourites' };

const NOT_ON_SALE: ReadonlySet<DishAvailability> = new Set([
    DishAvailability.NoPrice,
    DishAvailability.SoldOut,
]);

export interface HomeDish extends DishCard {
    readonly photo: Photo;
}

export interface DishGroup {
    readonly address: string | null;
    readonly dishes: readonly HomeDish[];
    readonly key: string;
    readonly name: string;
}

interface CategoryGroup {
    readonly address: string;
    readonly ids: readonly Id[];
    readonly key: string;
    readonly name: string;
    readonly place: number;
}

type HomeMenu = Pick<Menu, 'categories' | 'dishes'>;

function forHome(dishes: readonly Dish[]): HomeDish[] {
    return dishes
        .flatMap((dish) =>
            dish.photo === null ||
            dish.hiddenFromList ||
            NOT_ON_SALE.has(dish.availability)
                ? []
                : [{ ...DishCard.parse(dish), photo: dish.photo }],
        )
        .slice(0, MOST_DISHES);
}

function withBelow(id: Id, categories: readonly Category[]): Id[] {
    return [
        id,
        ...categories
            .filter(({ parentId }) => parentId === id)
            .flatMap((below) => withBelow(below.id, categories)),
    ];
}

function categoryGroups(
    categories: readonly Category[],
    t: Translator<'pages.home'>,
): CategoryGroup[] {
    const groups = new Map<string, CategoryGroup>();
    const shown = categories
        .filter(
            ({ hiddenPlaces, parentId }) =>
                parentId === null && !hiddenPlaces.includes(CategoryPlace.Home),
        )
        .toSorted((one, other) => one.position - other.position);
    for (const category of shown) {
        const isPizza = category.kind === CategoryKind.Pizza;
        const key = isPizza ? CategoryKind.Pizza : category.id;
        const known = groups.get(key);
        groups.set(key, {
            address: known?.address ?? category.address,
            ids: [...(known?.ids ?? []), ...withBelow(category.id, categories)],
            key,
            name: isPizza ? t('pizzas') : category.shortName,
            place: Math.min(
                known?.place ?? Infinity,
                (category.homePosition ?? 0) || Infinity,
            ),
        });
    }
    return [...groups.values()].toSorted((one, other) =>
        one.place === other.place ? 0 : one.place - other.place,
    );
}

export function dishGroups(
    { categories, dishes }: HomeMenu,
    favouriteIds: readonly Id[],
    t: Translator<'pages.home'>,
): DishGroup[] {
    const favourites = [...new Set(favouriteIds)].flatMap(
        (id) => dishes.find((dish) => dish.id === id) ?? [],
    );
    const inOrder = dishes.toSorted(
        (one, other) => one.position - other.position,
    );
    return [
        {
            ...FAVOURITES,
            dishes: forHome(favourites),
            name: t('favourites'),
        },
        ...categoryGroups(categories, t).map(({ address, ids, key, name }) => ({
            address,
            dishes: forHome(
                inOrder.filter(({ categoryIds }) =>
                    categoryIds.some((id) => ids.includes(id)),
                ),
            ),
            key,
            name,
        })),
    ].filter((group) => group.dishes.length > 0);
}
