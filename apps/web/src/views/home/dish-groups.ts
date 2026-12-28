import type { Id } from '@minomarkt/shared/shapes/basics';
import {
    type Category,
    type Dish,
    type Menu,
    Photo,
} from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    CategoryPlace,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';
import type * as z from 'zod';

import { DrawingName } from '~/components/drawings/names';
import { ShownDish } from '~/features/menu/shown-dish';
import {
    drawingOfDish,
    mostDrawn,
} from '~/features/search/page/dish-drawing';
import type { Translator } from '~/lib/i18n/translator';
import { routes } from '~/lib/routes';

const MOST_DISHES = 6;
const FAVOURITES = { address: null, key: 'favourites' };

const NOT_ON_SALE: ReadonlySet<DishAvailability> = new Set([
    DishAvailability.NoPrice,
    DishAvailability.SoldOut,
]);

const HomeDish = ShownDish.omit({
    hasChoices: true,
    labels: true,
    terms: true,
}).extend({ photo: Photo });
export type HomeDish = z.infer<typeof HomeDish>;

export interface DishGroup {
    readonly address: string | null;
    readonly dishes: readonly HomeDish[];
    readonly drawing: DrawingName;
    readonly key: string;
    readonly name: string;
}

interface CategoryGroup {
    readonly address: string;
    readonly ids: readonly Id[];
    readonly key: string;
    readonly localAddress: string | undefined;
    readonly name: string;
    readonly place: number;
}

type HomeMenu = Pick<Menu, 'categories' | 'dishes'>;

function isForHome({ availability, hiddenFromList, photo }: Dish): boolean {
    return photo !== null && !hiddenFromList && !NOT_ON_SALE.has(availability);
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
            localAddress: (known ?? category).localAddress,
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
    const known = new Map<Id, HomeDish>();
    const forHome = (wanted: readonly Dish[]): HomeDish[] =>
        wanted
            .filter(isForHome)
            .slice(0, MOST_DISHES)
            .map((dish) => {
                const shown = known.get(dish.id) ?? HomeDish.parse(dish);
                known.set(dish.id, shown);
                return shown;
            });
    return [
        {
            ...FAVOURITES,
            dishes: forHome(favourites),
            drawing: DrawingName.HeartPizza,
            name: t('favourites'),
        },
        ...categoryGroups(categories, t).map((group) => {
            const wanted = inOrder.filter(({ categoryIds }) =>
                categoryIds.some((id) => group.ids.includes(id)),
            );
            return {
                address: routes.category(group),
                dishes: forHome(wanted),
                drawing: mostDrawn(
                    wanted.map((dish) => drawingOfDish(dish, categories)),
                ),
                key: group.key,
                name: group.name,
            };
        }),
    ].filter((group) => group.dishes.length > 0);
}
