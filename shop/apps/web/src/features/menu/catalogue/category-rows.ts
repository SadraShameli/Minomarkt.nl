import type { Dish, Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { DrawingName } from '~/components/drawings/names';

import { chosenCategories, LABEL_NAMES } from './filter-dishes';
import {
    addressOfSelection,
    type CatalogueBook,
    CatalogueParameter,
    currentCategories,
    EVERYTHING,
    isFixed,
    isSameList,
    LABEL_PLACES,
    nameOf,
    PlaceKind,
    type Selection,
    splitValues,
} from './selection';

export interface CategoryRow {
    readonly categories: readonly string[];
    readonly count: number;
    readonly drawing: DrawingName;
    readonly name: string;
    readonly photo: Photo | null;
}

export interface CategoryChoice {
    readonly address: string;
    readonly name: string;
}

export interface CategoryGroup {
    readonly categories: readonly CategoryChoice[];
    readonly everything: string;
    readonly title: string;
}

export interface GroupLink {
    readonly address: string;
    readonly text: string;
}

export interface ChosenFilter {
    readonly key: string;
    readonly name: string;
    readonly without: Selection;
}

type Categories = Menu['categories'];

const PIZZAS = 'Pizza’s';
const PIZZA_ENDING = /\s*pizza.s$/iu;
const MOST_DRAWN = 3;
const ANY_SITE = 'https://shop.example.test';

const EVERYTHING_DRAWN = [
    DrawingName.DishWrap,
    DrawingName.DishPizza,
    DrawingName.Burger,
] as const;

const DRAWINGS_OF_KIND: Readonly<Record<CategoryKind, readonly DrawingName[]>> =
    {
        [CategoryKind.Pizza]: [DrawingName.DishPizza],
        [CategoryKind.Calzone]: [DrawingName.Calzone],
        [CategoryKind.Kumpir]: [DrawingName.Kumpir],
        [CategoryKind.TurkishPizza]: [DrawingName.TurkishPizza],
        [CategoryKind.Wraps]: [DrawingName.DishWrap],
        [CategoryKind.Kapsalon]: [DrawingName.Kapsalon],
        [CategoryKind.Platters]: [DrawingName.DishPlatter],
        [CategoryKind.Burgers]: [DrawingName.Burger],
        [CategoryKind.Salads]: [DrawingName.Salad],
        [CategoryKind.Drinks]: [DrawingName.Can, DrawingName.Ayran],
        [CategoryKind.Desserts]: [DrawingName.DishBaklava],
    };

function drawingsOf(
    chosen: readonly string[],
    categories: Categories,
): readonly DrawingName[] {
    const kinds = chosen.map(
        (address) =>
            categories.find((category) => category.address === address)?.kind ??
            null,
    );
    const [first = null] = kinds;
    if (kinds.length === 0) {
        return [];
    }
    if (kinds.every((kind) => kind === CategoryKind.Pizza)) {
        return DRAWINGS_OF_KIND[CategoryKind.Pizza];
    }
    if (kinds.length > 1) {
        return [];
    }
    return first === null ? [DrawingName.DishPlatter] : DRAWINGS_OF_KIND[first];
}

function drawingOf(
    chosen: readonly string[],
    categories: Categories,
): DrawingName {
    return drawingsOf(chosen, categories)[0] ?? DrawingName.OrderBag;
}

function dishesIn(
    dishes: readonly Dish[],
    chosen: Categories,
): readonly Dish[] {
    return dishes.filter(({ categoryIds }) =>
        chosen.some(({ id }) => categoryIds.includes(id)),
    );
}

function filledCategories(
    { categories }: Menu,
    dishes: readonly Dish[],
): Categories {
    return categories.filter(
        (category) => dishesIn(dishes, [category]).length > 0,
    );
}

function isPizza({ kind }: Categories[number]): boolean {
    return kind === CategoryKind.Pizza;
}

export function categoryRows(
    menu: Menu,
    dishes: readonly Dish[],
): CategoryRow[] {
    const filled = filledCategories(menu, dishes);
    const pizzas = filled.filter(isPizza);
    const rowOf = (name: string, chosen: Categories): CategoryRow => {
        const own = dishesIn(dishes, chosen);
        const addresses = chosen.map(({ address }) => address);
        return {
            categories: addresses,
            count: own.length,
            drawing: drawingOf(addresses, menu.categories),
            name,
            photo: own.find(({ photo }) => photo !== null)?.photo ?? null,
        };
    };
    return [
        {
            categories: [],
            count: dishes.length,
            drawing: DrawingName.OrderBag,
            name: 'Alles',
            photo:
                menu.packages.find(({ photo }) => photo !== null)?.photo ??
                null,
        },
        ...(pizzas.length === 0 ? [] : [rowOf(PIZZAS, pizzas)]),
        ...filled
            .filter((category) => !isPizza(category))
            .map((category) => rowOf(category.name, [category])),
    ];
}

function linkedCategories(
    address: string,
    book: CatalogueBook,
): readonly string[] {
    const { pathname, searchParams } = new URL(address, ANY_SITE);
    return pathname.replace(/\/*$/, '/') === book.orderPage
        ? currentCategories(
              book,
              splitValues(
                  searchParams.get(CatalogueParameter.Categories) ?? '',
              ),
          )
        : [];
}

export function categoryGroups(
    menu: Menu,
    dishes: readonly Dish[],
    links: readonly GroupLink[],
    book: CatalogueBook,
): CategoryGroup[] {
    const filled = filledCategories(menu, dishes);
    const choicesOf = (addresses: readonly string[]): CategoryChoice[] =>
        addresses.flatMap((address) =>
            filled
                .filter((category) => category.address === address)
                .map(({ name }) => ({ address, name })),
        );
    const pizzas = filled
        .filter(isPizza)
        .map(({ address, name }) => ({ address, name }));
    const groups: CategoryGroup[] =
        pizzas.length > 1
            ? [
                  {
                      categories: pizzas,
                      everything: 'Alle pizza’s',
                      title: PIZZAS,
                  },
              ]
            : [];
    for (const { address, text } of links) {
        const categories = choicesOf(linkedCategories(address, book));
        const isNew = !groups.some((group) =>
            isSameList(addressesOf(group), addressesOf({ categories })),
        );
        if (categories.length > 1 && isNew) {
            groups.push({
                categories,
                everything: categories.length === 2 ? 'Allebei' : text,
                title: text,
            });
        }
    }
    return groups;
}

export function addressesOf({
    categories,
}: Pick<CategoryGroup, 'categories'>): string[] {
    return categories.map(({ address }) => address);
}

export function chosenGroup(
    selection: Selection,
    groups: readonly CategoryGroup[],
): CategoryGroup | null {
    return isFixed(selection)
        ? null
        : (groups.find((group) =>
              isSameList(addressesOf(group), selection.categories),
          ) ?? null);
}

export function groupAround(
    selection: Selection,
    groups: readonly CategoryGroup[],
): CategoryGroup | null {
    const [only] = selection.categories;
    if (isFixed(selection)) {
        return null;
    }
    return (
        groups.find(
            (group) =>
                isSameList(addressesOf(group), selection.categories) ||
                (selection.categories.length === 1 &&
                    only !== undefined &&
                    addressesOf(group).includes(only)),
        ) ?? null
    );
}

export function shortKindName(name: string, { title }: CategoryGroup): string {
    return title === PIZZAS ? name.replace(PIZZA_ENDING, '') || name : name;
}

export function isActiveRow(
    { categories }: Pick<CategoryRow, 'categories'>,
    selection: Selection,
): boolean {
    if (categories.length === 0) {
        return selection.place === null && selection.categories.length === 0;
    }
    return (
        !isFixed(selection) &&
        selection.categories.length > 0 &&
        (isSameList(categories, selection.categories) ||
            (categories.length > 1 &&
                selection.categories.every((address) =>
                    categories.includes(address),
                )))
    );
}

export function bagDrawings(
    selection: Selection,
    groups: readonly CategoryGroup[],
    categories: Categories,
): readonly DrawingName[] {
    const own = drawingsOf(chosenCategories(selection), categories);
    const group = chosenGroup(selection, groups);
    if (own.length > 0) {
        return own;
    }
    return group === null
        ? EVERYTHING_DRAWN
        : addressesOf(group)
              .slice(0, MOST_DRAWN)
              .map((address) => drawingOf([address], categories));
}

export function chosenFilters(
    selection: Selection,
    groups: readonly CategoryGroup[],
    book: CatalogueBook,
): ChosenFilter[] {
    const { categories, ingredients, labels, place } = selection;
    const isRow =
        !isFixed(selection) &&
        (categories.length === 1 || chosenGroup(selection, groups) !== null);
    const isPage =
        place?.kind === PlaceKind.Ingredient &&
        categories.length === 0 &&
        isSameList(ingredients, [place.address]);
    const termsOf = (
        kind: PlaceKind,
        field: 'allergens' | 'categories' | 'ingredients',
    ): ChosenFilter[] =>
        selection[field].map((address) => ({
            key: `${kind}:${address}`,
            name: nameOf(book, { address, kind }),
            without: {
                ...selection,
                [field]: selection[field].filter((one) => one !== address),
            },
        }));
    return [
        ...labels.map((label) => ({
            key: `label:${LABEL_PLACES[label].address}`,
            name: LABEL_NAMES[label],
            without: {
                ...selection,
                labels: labels.filter((one) => one !== label),
            },
        })),
        ...(isRow ? [] : termsOf(PlaceKind.Category, 'categories')),
        ...(isPage ? [] : termsOf(PlaceKind.Ingredient, 'ingredients')),
        ...termsOf(PlaceKind.Allergen, 'allergens'),
    ];
}

export function clearedAddress(
    selection: Selection,
    chosen: readonly ChosenFilter[],
    book: CatalogueBook,
): string {
    return addressOfSelection(
        selection.word !== '' && chosen.length === 0
            ? { ...selection, word: '' }
            : EVERYTHING,
        book,
    );
}
