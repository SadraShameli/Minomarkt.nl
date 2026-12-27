import type {
    Category,
    Dish,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import {
    createLoader,
    createSerializer,
    parseAsInteger,
    parseAsString,
} from 'nuqs/server';

import { PACKAGES_PAGE } from '~/components/frame/page-addresses';
import type { ListChoices } from '~/components/page/list-bar';
import {
    type AskedParameters,
    cleanWord,
    severalValues,
} from '~/features/menu/catalogue/selection';

export const PackagesParameter = {
    Categories: '_bundle_category',
    Page: '_paged',
    Word: '_bundle_search',
} as const;

const PACKAGES_PER_PAGE = 6;
const MOST_WORDS = 6;
const SHORTEST_WORD = 2;
const MARKS = /\p{Diacritic}/gu;
const BETWEEN_WORDS = /[\s#]+/u;
const NUMBER = /^\d+$/;
const WITHOUT_BURGER = 'Patat en snacks';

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

export interface PackagesView {
    readonly active: readonly string[];
    readonly addresses: readonly string[];
    readonly advice: string;
    readonly choices: ListChoices;
    readonly clearLabel: string;
    readonly count: string;
    readonly isFiltered: boolean;
    readonly packages: readonly Package[];
    readonly page: number;
    readonly word: string;
}

type CategoriesOf = (offered: Package) => readonly Category[];

function plain(text: string): string {
    return text
        .normalize('NFD')
        .replaceAll(MARKS, '')
        .toLowerCase()
        .replaceAll('’', "'");
}

function wordsIn(search: string): string[] {
    const words = plain(search)
        .split(BETWEEN_WORDS)
        .filter((word) => NUMBER.test(word) || word.length >= SHORTEST_WORD);
    return [...new Set(words)].slice(0, MOST_WORDS);
}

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
    const words = wordsIn(word);
    const hasAll = (text: string): boolean => {
        const plainText = plain(text);
        return (
            words.length > 0 && words.every((one) => plainText.includes(one))
        );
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

function narrowingCategories(
    { categories, packages }: Menu,
    dishes: ReadonlyMap<string, Dish>,
    categoriesOf: CategoriesOf,
): Pick<Category, 'address' | 'name'>[] {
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
            address,
            name:
                kind === CategoryKind.Burgers && !hasBurger
                    ? WITHOUT_BURGER
                    : name,
        }))
        .toSorted((one, other) =>
            one.name.localeCompare(other.name, 'nl', {
                numeric: true,
                sensitivity: 'base',
            }),
        );
}

function adviceFor(word: string, active: readonly string[]): string {
    if (word === '') {
        return 'Kies een ander filter.';
    }
    return active.length === 0
        ? 'Probeer een ander woord.'
        : 'Probeer een ander woord of wis de filters.';
}

export function packagesView(menu: Menu, asked: AskedParameters): PackagesView {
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
    const labels = narrowingCategories(menu, dishes, categoriesOf);
    const active = values.categories.filter((address) =>
        labels.some((label) => label.address === address),
    );
    const found = matching(menu.packages, word, dishes).filter((offered) =>
        active.every((address) =>
            categoriesOf(offered).some(
                (category) => category.address === address,
            ),
        ),
    );
    const possible = new Set(
        found.flatMap((offered) =>
            categoriesOf(offered).map(({ address }) => address),
        ),
    );
    const pages = Math.max(1, Math.ceil(found.length / PACKAGES_PER_PAGE));
    const page = Math.min(pages, Math.max(1, values.page));
    const start = (page - 1) * PACKAGES_PER_PAGE;
    const addressFor = (categories: string[], toPage = 1): string =>
        serialize(PACKAGES_PAGE, { categories, page: toPage, word });

    return {
        active,
        addresses: Array.from({ length: pages }, (_, index) =>
            addressFor(active, index + 1),
        ),
        advice: adviceFor(word, active),
        choices: {
            isSeveral: true,
            items: [
                {
                    isActive: active.length === 0,
                    isAvailable: true,
                    label: 'Alles',
                    url: addressFor([]),
                    value: '',
                },
                ...labels.map(({ address, name }) => {
                    const isActive = active.includes(address);
                    return {
                        isActive,
                        isAvailable: isActive || possible.has(address),
                        label: name,
                        url: addressFor(
                            isActive
                                ? active.filter((one) => one !== address)
                                : [...active, address],
                        ),
                        value: address,
                    };
                }),
            ],
            label: 'Bevat',
            parameter: PackagesParameter.Categories,
        },
        clearLabel:
            word !== '' && active.length === 0
                ? 'Wis zoekwoord'
                : 'Wis filters',
        count: `${found.length} ${found.length === 1 ? 'pakket' : 'pakketten'}`,
        isFiltered: word !== '' || active.length > 0,
        packages: found.slice(start, start + PACKAGES_PER_PAGE),
        page,
        word,
    };
}
