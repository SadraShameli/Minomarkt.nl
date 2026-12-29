import type { Dish, Menu, Photo } from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { DrawingName } from '~/components/drawings/names';
import { DISH_KINDS } from '~/features/menu/dish-kinds';
import type { Translator } from '~/lib/i18n/translator';

import {
    chosenCategories,
    type LabelTranslator,
    type ListedCategory,
} from './filter-dishes';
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
    readonly opens: readonly string[];
    readonly photo: Photo | null;
}

export interface CategoryChoice {
    readonly address: string;
    readonly name: string;
}

export interface CategoryGroup {
    readonly categories: readonly CategoryChoice[];
    readonly everything: string;
    readonly isPizza: boolean;
    readonly opens: readonly string[];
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

type Categories = readonly ListedCategory[];
type CatalogueTranslator = Translator<'menu.catalogue'>;

const PIZZA_ENDING = /\s*pizza.s$/iu;
const MOST_DRAWN = 3;
const ANY_SITE = 'https://shop.example.test';

const EVERYTHING_DRAWN = [
    DrawingName.DishWrap,
    DrawingName.DishPizza,
    DrawingName.Burger,
] as const;

const OWN_DRAWINGS: Partial<
    Readonly<Record<CategoryKind, readonly DrawingName[]>>
> = {
    [CategoryKind.Burgers]: [DrawingName.Burger],
    [CategoryKind.Drinks]: [DrawingName.Can, DrawingName.Ayran],
};

function drawingsOfKind(kind: CategoryKind): readonly DrawingName[] {
    return (
        OWN_DRAWINGS[kind] ??
        DISH_KINDS[kind].slice(0, 1).map(({ drawing }) => drawing)
    );
}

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
        return drawingsOfKind(CategoryKind.Pizza);
    }
    if (kinds.length > 1) {
        return [];
    }
    return first === null ? [DrawingName.DishPlatter] : drawingsOfKind(first);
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
): Menu['categories'] {
    return categories.filter(
        (category) => dishesIn(dishes, [category]).length > 0,
    );
}

function isPizzaCategory({ kind }: Categories[number]): boolean {
    return kind === CategoryKind.Pizza;
}

function wholeCategory(
    dishes: readonly Dish[],
    chosen: Menu['categories'],
): Menu['categories'][number] | undefined {
    const { length } = dishesIn(dishes, chosen);
    return chosen.find(
        (category) => dishesIn(dishes, [category]).length === length,
    );
}

export function categoryRows(
    menu: Menu,
    dishes: readonly Dish[],
    t: CatalogueTranslator,
): CategoryRow[] {
    const filled = filledCategories(menu, dishes);
    const pizzas = filled.filter(isPizzaCategory);
    const rowOf = (name: string, chosen: Menu['categories']): CategoryRow => {
        const own = dishesIn(dishes, chosen);
        const whole = wholeCategory(dishes, chosen);
        const addresses = chosen.map(({ address }) => address);
        return {
            categories: addresses,
            count: own.length,
            drawing: drawingOf(addresses, menu.categories),
            name,
            opens: whole ? [whole.address] : addresses,
            photo:
                whole?.photo ??
                own.find(({ photo }) => photo !== null)?.photo ??
                null,
        };
    };
    return [
        {
            categories: [],
            count: dishes.length,
            drawing: DrawingName.OrderBag,
            name: t('everything'),
            opens: [],
            photo:
                menu.packages.find(({ photo }) => photo !== null)?.photo ??
                null,
        },
        ...(pizzas.length === 0 ? [] : [rowOf(t('pizzas'), pizzas)]),
        ...filled
            .filter((category) => !isPizzaCategory(category))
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
    t: CatalogueTranslator,
): CategoryGroup[] {
    const filled = filledCategories(menu, dishes);
    const choicesOf = (addresses: readonly string[]): CategoryChoice[] =>
        addresses.flatMap((address) =>
            filled
                .filter((category) => category.address === address)
                .map(({ name }) => ({ address, name })),
        );
    const ofPizza = filled.filter(isPizzaCategory);
    const whole = wholeCategory(dishes, ofPizza);
    const pizzas = ofPizza
        .filter((category) => category !== whole)
        .map(({ address, name }) => ({ address, name }));
    const groups: CategoryGroup[] =
        ofPizza.length > 1
            ? [
                  {
                      categories: pizzas,
                      everything: t('allPizzas'),
                      isPizza: true,
                      opens: whole
                          ? [whole.address]
                          : pizzas.map(({ address }) => address),
                      title: t('pizzas'),
                  },
              ]
            : [];
    for (const { address, text } of links) {
        const categories = choicesOf(linkedCategories(address, book));
        const isNew = groups.every(
            (group) =>
                !isSameList(addressesOf(group), addressesOf({ categories })),
        );
        if (categories.length > 1 && isNew) {
            groups.push({
                categories,
                everything: categories.length === 2 ? t('both') : text,
                isPizza: false,
                opens: addressesOf({ categories }),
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
                isSameList(group.opens, selection.categories) ||
                (selection.categories.length === 1 &&
                    only !== undefined &&
                    addressesOf(group).includes(only)),
        ) ?? null
    );
}

export function shortKindName(
    name: string,
    { isPizza }: CategoryGroup,
): string {
    return isPizza ? name.replace(PIZZA_ENDING, '') || name : name;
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
    if (own.length > 0) {
        return own;
    }
    const group = chosenGroup(selection, groups);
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
    t: LabelTranslator,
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
            name: t(label),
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
