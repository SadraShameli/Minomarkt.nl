import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishLabel,
    TermKind,
} from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';

import type { Translator } from '~/lib/i18n/translator';

import {
    type CatalogueBook,
    CatalogueParameter,
    type CataloguePlace,
    isFixed,
    isPlaceOfLabel,
    LABEL_PLACES,
    type Named,
    PlaceKind,
    type Selection,
} from './selection';

export type FilterParameter =
    | typeof CatalogueParameter.Categories
    | typeof CatalogueParameter.Ingredients
    | typeof CatalogueParameter.Labels;

export interface FilterOption {
    readonly address: string;
    readonly isFolded: boolean;
    readonly name: string;
}

export interface CatalogueFilter {
    readonly label: string;
    readonly options: readonly FilterOption[];
    readonly parameter: FilterParameter;
}

export type FilteredDish = Pick<Dish, 'categoryIds' | 'labels'> & {
    readonly tags: readonly Pick<Dish['tags'][number], 'address'>[];
    readonly terms: readonly Pick<Dish['terms'][number], 'address' | 'kind'>[];
};

export interface DishSlice<Item> {
    readonly dishes: readonly Item[];
    readonly page: number;
    readonly pages: number;
}

const DISHES_PER_PAGE = 12;
const MOST_INGREDIENTS = 16;

export type LabelTranslator = Translator<'common.dish.labels'>;

export interface FilterWords {
    readonly labels: LabelTranslator;
    readonly locale: Locale;
    readonly t: Translator<'menu.catalogue'>;
}

export type ListedCategory = Pick<
    Menu['categories'][number],
    'address' | 'id' | 'kind' | 'name'
>;

type Categories = readonly ListedCategory[];

function categoriesOf(dish: FilteredDish, categories: Categories): string[] {
    return categories
        .filter(({ id }) => dish.categoryIds.includes(id))
        .map(({ address }) => address);
}

function termsOf({ terms }: FilteredDish, kind: TermKind): string[] {
    return terms
        .filter((term) => term.kind === kind)
        .map(({ address }) => address);
}

function hasAny(
    chosen: readonly string[],
    own: () => readonly string[],
): boolean {
    return chosen.length === 0 || own().some((one) => chosen.includes(one));
}

function belongsTo(
    dish: FilteredDish,
    { address, kind }: CataloguePlace,
): boolean {
    switch (kind) {
        case PlaceKind.Allergen: {
            return termsOf(dish, TermKind.Allergen).includes(address);
        }
        case PlaceKind.Diet: {
            return termsOf(dish, TermKind.Diet).includes(address);
        }
        case PlaceKind.Tag: {
            return dish.tags.some((tag) => tag.address === address);
        }
        case PlaceKind.Category:
        case PlaceKind.Ingredient: {
            return true;
        }
    }
}

export function firstCategoriesFirst<Item extends Pick<Dish, 'categoryIds'>>(
    dishes: readonly Item[],
    categories: Categories,
    firstCategoryIds: readonly Id[],
): Item[] {
    const ranks = new Map(
        [...new Set(firstCategoryIds)].map((id, rank) => [id, rank]),
    );
    const rankOf = ({ categoryIds }: Item): number => {
        const first = categories.find(
            ({ id }) => categoryIds.includes(id) && ranks.has(id),
        );
        return ranks.get(first?.id ?? '') ?? ranks.size;
    };
    return dishes.toSorted((one, other) => rankOf(one) - rankOf(other));
}

export function listedDishes(
    { categories, dishes }: Menu,
    firstCategoryIds: readonly Id[] = [],
): Dish[] {
    return firstCategoriesFirst(
        dishes.filter(({ hiddenFromList }) => !hiddenFromList),
        categories,
        firstCategoryIds,
    );
}

export function dishesInOrder<Item extends Pick<Dish, 'id'>>(
    dishes: readonly Item[],
    foundIds: readonly Id[],
): Item[] {
    const known = new Map(dishes.map((dish) => [dish.id, dish]));
    return [...new Set(foundIds)].flatMap((id) => known.get(id) ?? []);
}

export function filterDishes<Item extends FilteredDish>(
    dishes: readonly Item[],
    selection: Selection,
    categories: Categories,
): Item[] {
    const { allergens, ingredients, labels, place } = selection;
    return dishes.filter(
        (dish) =>
            hasAny(selection.categories, () =>
                categoriesOf(dish, categories),
            ) &&
            hasAny(ingredients, () => termsOf(dish, TermKind.Ingredient)) &&
            hasAny(allergens, () => termsOf(dish, TermKind.Allergen)) &&
            labels.every((label) => dish.labels.includes(label)) &&
            (place === null || belongsTo(dish, place)),
    );
}

export function sliceOf<Item>(
    dishes: readonly Item[],
    askedPage: number,
): DishSlice<Item> {
    const pages = Math.max(1, Math.ceil(dishes.length / DISHES_PER_PAGE));
    const page = Math.min(pages, Math.max(1, askedPage));
    const start = (page - 1) * DISHES_PER_PAGE;
    return {
        dishes: dishes.slice(start, start + DISHES_PER_PAGE),
        page,
        pages,
    };
}

export function mixesCategories(
    dishes: readonly FilteredDish[],
    { word }: Pick<Selection, 'word'>,
): boolean {
    return (
        word !== '' ||
        new Set(dishes.map(({ categoryIds }) => categoryIds[0])).size > 1
    );
}

export function dishCountText(
    count: number,
    chosen: readonly string[],
    categories: Categories,
    t: Translator<'common.count'>,
): string {
    const isDrinks =
        chosen.length > 0 &&
        chosen.every((address) =>
            categories.some(
                (category) =>
                    category.address === address &&
                    category.kind === CategoryKind.Drinks,
            ),
        );
    if (count === 0) {
        return t(isDrinks ? 'noDrinks' : 'noDishes');
    }
    return t(isDrinks ? 'drinks' : 'dishes', { count });
}

function countsOf(values: readonly string[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const value of values) {
        counts.set(value, (counts.get(value) ?? 0) + 1);
    }
    return counts;
}

function labelOptions(
    found: readonly FilteredDish[],
    { labels, place }: Selection,
    t: LabelTranslator,
): FilterOption[] {
    return Object.values(DishLabel)
        .filter(
            (label) =>
                labels.includes(label) ||
                (!isPlaceOfLabel(label, place) &&
                    found.some((dish) => dish.labels.includes(label))),
        )
        .map((label) => ({
            address: LABEL_PLACES[label].address,
            isFolded: false,
            name: t(label),
        }));
}

function categoryOptions(
    found: readonly FilteredDish[],
    chosen: readonly string[],
    categories: Categories,
): FilterOption[] {
    return categories
        .filter(
            ({ address, id }) =>
                chosen.includes(address) ||
                found.some(({ categoryIds }) => categoryIds.includes(id)),
        )
        .map(({ address, name }) => ({ address, isFolded: false, name }));
}

function ingredientOptions(
    found: readonly FilteredDish[],
    chosen: readonly string[],
    ingredients: readonly Named[],
    locale: Locale,
): FilterOption[] {
    const counts = countsOf(
        found.flatMap((dish) => termsOf(dish, TermKind.Ingredient)),
    );
    const mostUsed = new Set(
        [...counts]
            .toSorted(([, one], [, other]) => other - one)
            .slice(0, MOST_INGREDIENTS)
            .map(([address]) => address),
    );
    return ingredients
        .filter(
            ({ address }) => counts.has(address) || chosen.includes(address),
        )
        .map(({ address, name }) => ({
            address,
            isFolded: !chosen.includes(address) && !mostUsed.has(address),
            name,
        }))
        .toSorted((one, other) =>
            one.name.localeCompare(other.name, locale, {
                sensitivity: 'base',
            }),
        );
}

export function catalogueFilters(
    searched: readonly FilteredDish[],
    selection: Selection,
    categories: Categories,
    { places }: CatalogueBook,
    { labels, locale, t }: FilterWords,
): CatalogueFilter[] {
    const without = (change: Partial<Selection>): FilteredDish[] =>
        filterDishes(searched, { ...selection, ...change }, categories);
    const filters: CatalogueFilter[] = [
        {
            label: t('preference'),
            options: labelOptions(without({}), selection, labels),
            parameter: CatalogueParameter.Labels,
        },
        {
            label: t('category'),
            options: categoryOptions(
                without({ categories: [] }),
                selection.categories,
                categories,
            ),
            parameter: CatalogueParameter.Categories,
        },
        {
            label: t('ingredients'),
            options: ingredientOptions(
                without({ ingredients: [] }),
                selection.ingredients,
                places[PlaceKind.Ingredient],
                locale,
            ),
            parameter: CatalogueParameter.Ingredients,
        },
    ];
    return filters.filter(({ options }) => options.length > 0);
}

export function chosenCategories(selection: Selection): readonly string[] {
    return isFixed(selection) ? [] : selection.categories;
}
