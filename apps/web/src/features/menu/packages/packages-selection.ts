import type {
    Category,
    Dish,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    createLoader,
    createSerializer,
    parseAsInteger,
    parseAsString,
    type SearchParams,
} from 'nuqs/server';

import { DrawingName } from '~/components/drawings/names';
import type { ListChoice } from '~/components/page/list-bar';
import { drawnDishes, packedDishes } from '~/features/dish';
import { cleanWord, severalValues } from '~/features/menu/catalogue/selection';
import { DISH_KINDS } from '~/features/menu/dish-kinds';
import type { Translator } from '~/lib/i18n/translator';
import { Parameter } from '~/lib/parameters';
import { plainText, plainWords } from '~/lib/plain-words';
import { routes } from '~/lib/routes';

import { MOST_TILES } from './tile-plan';

export const PackagesParameter = {
    Categories: Parameter.Category,
    Page: Parameter.Page,
    Word: Parameter.Word,
} as const;

const MOST_IN_BAG = 5;

const EVERYTHING_DRAWN: readonly DrawingName[] = [
    DrawingName.DishPizza,
    DrawingName.Kapsalon,
    DrawingName.Fries,
    DrawingName.TurkishPizza,
];

const KEYS = {
    word: PackagesParameter.Word,
    categories: PackagesParameter.Categories,
    page: PackagesParameter.Page,
} as const;

const PARSERS = {
    word: parseAsString.withDefault(''),
    categories: severalValues,
    page: parseAsInteger.withDefault(1),
};

const load = createLoader(PARSERS, { urlKeys: KEYS });
const serialize = createSerializer(PARSERS, { urlKeys: KEYS });

export interface PackageChoice extends ListChoice {
    readonly drawing: DrawingName;
    readonly packed: readonly DrawingName[];
}

export interface PackagesView {
    readonly active: readonly string[];
    readonly addresses: readonly string[];
    readonly advice: string;
    readonly choices: readonly PackageChoice[];
    readonly clearLabel: string;
    readonly count: string;
    readonly isFiltered: boolean;
    readonly packages: readonly Package[];
    readonly page: number;
    readonly word: string;
}

export interface PackagesWords {
    readonly common: Translator<'common'>;
    readonly locale: Locale;
    readonly t: Translator<'menu'>;
}

type CategoriesOf = (offered: Package) => readonly Category[];

function dishesOf(
    { items }: Package,
    dishes: ReadonlyMap<string, Dish>,
): Dish[] {
    return items.flatMap(({ dishId }) => dishes.get(dishId) ?? []);
}

function matching(
    packages: readonly Package[],
    word: string,
    dishes: ReadonlyMap<string, Dish>,
): readonly Package[] {
    if (word === '') {
        return packages;
    }
    const words = plainWords(word);
    const hasAll = (text: string): boolean => {
        const plain = plainText(text);
        return words.length > 0 && words.every((one) => plain.includes(one));
    };
    const byName = packages.filter(({ description, name, subtitle }) =>
        hasAll(`${name} ${subtitle} ${description}`),
    );
    const byDish = packages.filter(
        (offered) =>
            !byName.includes(offered) &&
            hasAll(
                dishesOf(offered, dishes)
                    .map(({ name }) => name)
                    .join(' '),
            ),
    );
    return [...byName, ...byDish];
}

function isBurger(dish: Dish, categories: readonly Category[]): boolean {
    return (
        dish.address.includes('burger') &&
        categories.some(
            ({ id, kind }) =>
                kind === CategoryKind.Burgers && dish.categoryIds.includes(id),
        )
    );
}

function drawingOf(kind: Category['kind'], hasBurger: boolean): DrawingName {
    if (kind === CategoryKind.Burgers && hasBurger) {
        return DrawingName.Burger;
    }
    const [first] = kind === null ? [] : DISH_KINDS[kind];
    return first?.drawing ?? DrawingName.DishPlatter;
}

function narrowingCategories(
    { categories, packages }: Menu,
    dishes: ReadonlyMap<string, Dish>,
    categoriesOf: CategoriesOf,
    { locale, t }: PackagesWords,
): Pick<PackageChoice, 'drawing' | 'label' | 'value'>[] {
    const hasBurger = packages.some((offered) =>
        dishesOf(offered, dishes).some((dish) => isBurger(dish, categories)),
    );
    return categories
        .filter((category) => {
            const holders = packages.filter((offered) =>
                categoriesOf(offered).includes(category),
            );
            return holders.length > 0 && holders.length < packages.length;
        })
        .map(({ address, kind, name }) => ({
            drawing: drawingOf(kind, hasBurger),
            label:
                kind === CategoryKind.Burgers && !hasBurger
                    ? t('packages.snacks')
                    : name,
            value: address,
        }))
        .toSorted((one, other) =>
            one.label.localeCompare(other.label, locale, {
                numeric: true,
                sensitivity: 'base',
            }),
        );
}

function adviceFor(
    word: string,
    active: readonly string[],
    t: PackagesWords['t'],
): string {
    if (word === '') {
        return t('advice.filter');
    }
    return t(active.length === 0 ? 'advice.word' : 'advice.wordOrClear');
}

export function packagesView(
    menu: Menu,
    asked: SearchParams,
    words: PackagesWords,
): PackagesView {
    const { common, t } = words;
    const values = load({ ...asked });
    const word = cleanWord(values.word);
    const dishes = new Map(menu.dishes.map((dish) => [dish.id, dish]));
    const known = new Map(
        menu.packages.map((offered) => {
            const ids = new Set(
                dishesOf(offered, dishes).flatMap(
                    ({ categoryIds }) => categoryIds,
                ),
            );
            return [
                offered.id,
                menu.categories.filter(({ id }) => ids.has(id)),
            ];
        }),
    );
    const categoriesOf: CategoriesOf = ({ id }) => known.get(id) ?? [];
    const labels = narrowingCategories(menu, dishes, categoriesOf, words);
    const active = values.categories.filter((address) =>
        labels.some(({ value }) => value === address),
    );
    const matched = matching(menu.packages, word, dishes);
    const found = matched.filter((offered) =>
        active.every((address) =>
            categoriesOf(offered).some(
                (category) => category.address === address,
            ),
        ),
    );
    const possible = new Set(
        matched.flatMap((offered) =>
            categoriesOf(offered).map(({ address }) => address),
        ),
    );
    const pages = Math.max(1, Math.ceil(found.length / MOST_TILES));
    const page = Math.min(pages, Math.max(1, values.page));
    const start = (page - 1) * MOST_TILES;
    const drawnIn = (packages: readonly Package[]): DrawingName[] =>
        packages.flatMap((offered) =>
            drawnDishes(
                packedDishes(offered, menu.dishes),
                menu.categories,
            ).map(({ drawing }) => drawing),
        );
    const inBag = (names: readonly DrawingName[]): DrawingName[] =>
        [...new Set(names)].slice(0, MOST_IN_BAG);
    const everything = drawnIn(menu.packages);
    const addressFor = (categories: string[], toPage = 1): string =>
        serialize(routes.packages, { categories, page: toPage, word });

    return {
        active,
        addresses: Array.from({ length: pages }, (_, index) =>
            addressFor(active, index + 1),
        ),
        advice: adviceFor(word, active, t),
        choices: [
            {
                drawing: DrawingName.Takeaway,
                isActive: active.length === 0,
                isAvailable: true,
                label: t('catalogue.everything'),
                packed: inBag([
                    ...EVERYTHING_DRAWN.filter((name) =>
                        everything.includes(name),
                    ),
                    ...everything,
                ]),
                url: addressFor([]),
                value: '',
            },
            ...labels.map(({ drawing, label, value }) => {
                const isActive = active.includes(value);
                const holders = menu.packages.filter((offered) =>
                    categoriesOf(offered).some(
                        ({ address }) => address === value,
                    ),
                );
                return {
                    drawing,
                    isActive,
                    isAvailable: isActive || possible.has(value),
                    label,
                    packed: inBag([drawing, ...drawnIn(holders)]),
                    url: addressFor([value]),
                    value,
                };
            }),
        ],
        clearLabel: common(
            word !== '' && active.length === 0 ? 'clearWord' : 'clearFilters',
        ),
        count: common('count.packages', { count: found.length }),
        isFiltered: word !== '' || active.length > 0,
        packages: found.slice(start, start + MOST_TILES),
        page,
        word,
    };
}
