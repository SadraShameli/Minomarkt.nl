import { isPlacedAt, type Placed } from '@minomarkt/shared/placed';
import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import { DishLabel, TermKind } from '@minomarkt/shared/values/catalogue';
import type { Locale } from '@minomarkt/shared/values/locale';
import {
    createLoader,
    createMultiParser,
    createSerializer,
    parseAsInteger,
    parseAsString,
    type SearchParams,
} from 'nuqs/server';

import { folders, routes } from '~/lib/routes';

export const CatalogueParameter = {
    Allergens: '_product_allergens',
    Categories: '_product_category',
    Ingredients: '_product_ingredients',
    Labels: '_product_labels',
    Page: '_paged',
    Word: '_product_search',
} as const;

export type CatalogueParameter =
    (typeof CatalogueParameter)[keyof typeof CatalogueParameter];

export const PlaceKind = {
    Allergen: 'allergen',
    Category: 'category',
    Diet: 'diet',
    Ingredient: 'ingredient',
    Tag: 'tag',
} as const;

export type PlaceKind = (typeof PlaceKind)[keyof typeof PlaceKind];

export interface CataloguePlace {
    readonly address: string;
    readonly kind: PlaceKind;
}

export interface Named extends Placed {
    readonly name: string;
}

export interface CatalogueBook {
    readonly formerCategories: Readonly<Record<string, string>>;
    readonly orderPage: string;
    readonly places: Readonly<Record<PlaceKind, readonly Named[]>>;
}

export interface Selection {
    readonly allergens: readonly string[];
    readonly categories: readonly string[];
    readonly ingredients: readonly string[];
    readonly labels: readonly DishLabel[];
    readonly place: CataloguePlace | null;
    readonly word: string;
}

export interface FormerAddress {
    readonly from: string;
    readonly id: string;
}

const SEPARATOR = ',';
const LIST_MARK = '[]';
const LONGEST_WORD = 100;
const ANY_SITE = 'https://shop.example.test';

const FIXED_KINDS: ReadonlySet<PlaceKind> = new Set([
    PlaceKind.Allergen,
    PlaceKind.Diet,
    PlaceKind.Tag,
]);

export const LABEL_PLACES: Readonly<Record<DishLabel, CataloguePlace>> = {
    [DishLabel.Vegetarian]: {
        address: 'vegetarisch',
        kind: PlaceKind.Diet,
    },
    [DishLabel.Spicy]: { address: 'pittig', kind: PlaceKind.Tag },
};

const LABELS = Object.values(DishLabel);

export function splitValues(values: string): string[] {
    return [...new Set(values.split(SEPARATOR).filter(Boolean))];
}

export function cleanWord(word: string): string {
    return Array.from(word.trim().replaceAll(/\s+/g, ' '))
        .slice(0, LONGEST_WORD)
        .join('');
}

export function isSameList(
    one: readonly string[],
    other: readonly string[],
): boolean {
    return (
        one.length === other.length &&
        one.every((value) => other.includes(value))
    );
}

export const severalValues = createMultiParser<string[]>({
    eq: isSameList,
    parse: (values) => splitValues(values.join(SEPARATOR)),
    serialize: (values) =>
        values.length === 0 ? [] : [values.join(SEPARATOR)],
}).withDefault([]);

const KEYS = {
    word: CatalogueParameter.Word,
    categories: CatalogueParameter.Categories,
    ingredients: CatalogueParameter.Ingredients,
    allergens: CatalogueParameter.Allergens,
    labels: CatalogueParameter.Labels,
    page: CatalogueParameter.Page,
} as const;

const PARSERS = {
    word: parseAsString.withDefault(''),
    categories: severalValues,
    ingredients: severalValues,
    allergens: severalValues,
    labels: severalValues,
    page: parseAsInteger.withDefault(1),
};

const LIST_PARSERS = {
    categories: severalValues,
    ingredients: severalValues,
    allergens: severalValues,
    labels: severalValues,
};

const LIST_KEYS = {
    categories: `${CatalogueParameter.Categories}${LIST_MARK}`,
    ingredients: `${CatalogueParameter.Ingredients}${LIST_MARK}`,
    allergens: `${CatalogueParameter.Allergens}${LIST_MARK}`,
    labels: `${CatalogueParameter.Labels}${LIST_MARK}`,
} as const;

const loadValues = createLoader(PARSERS, { urlKeys: KEYS });
const loadLists = createLoader(LIST_PARSERS, { urlKeys: LIST_KEYS });
const serialize = createSerializer(PARSERS, { urlKeys: KEYS });

function tagsOf(dishes: readonly Dish[], locale: Locale): Named[] {
    const tags = new Map(
        dishes.flatMap(({ tags: own }) =>
            own.map(
                ({ address, localAddress, name }) =>
                    [address, { address, localAddress, name }] as const,
            ),
        ),
    );
    return [...tags.values()].toSorted((one, other) =>
        one.name.localeCompare(other.name, locale),
    );
}

function formerCategoriesOf(
    { categories }: Menu,
    moved: readonly FormerAddress[],
): Record<string, string> {
    const folder = `${folders.category}/`;
    return Object.fromEntries(
        moved.flatMap(({ from, id }) => {
            const now = categories.find((category) => category.id === id);
            const former = from.split('/').findLast(Boolean);
            return now && former && from.startsWith(folder)
                ? [[former, now.address]]
                : [];
        }),
    );
}

export function catalogueBook(
    menu: Menu,
    moved: readonly FormerAddress[],
    orderPage: string,
    locale: Locale,
): CatalogueBook {
    const termsOf = (wanted: TermKind): Named[] =>
        menu.terms
            .filter(({ kind }) => kind === wanted)
            .map(({ address, localAddress, name }) => ({
                address,
                localAddress,
                name,
            }));
    return {
        formerCategories: formerCategoriesOf(menu, moved),
        orderPage,
        places: {
            [PlaceKind.Allergen]: termsOf(TermKind.Allergen),
            [PlaceKind.Category]: menu.categories.map(
                ({ address, localAddress, name }) => ({
                    address,
                    localAddress,
                    name,
                }),
            ),
            [PlaceKind.Diet]: termsOf(TermKind.Diet),
            [PlaceKind.Ingredient]: termsOf(TermKind.Ingredient),
            [PlaceKind.Tag]: tagsOf(menu.dishes, locale),
        },
    };
}

export function nameOf(
    book: CatalogueBook,
    { address, kind }: CataloguePlace,
): string {
    return (
        book.places[kind].find((place) => place.address === address)?.name ??
        address
    );
}

function isKnown(
    { places }: CatalogueBook,
    { address, kind }: CataloguePlace,
): boolean {
    return places[kind].some((place) => place.address === address);
}

export function currentCategories(
    book: CatalogueBook,
    addresses: readonly string[],
): string[] {
    const { formerCategories } = book;
    return [
        ...new Set(
            addresses.map((address) =>
                isKnown(book, { address, kind: PlaceKind.Category }) ||
                !Object.hasOwn(formerCategories, address)
                    ? address
                    : (formerCategories[address] ?? address),
            ),
        ),
    ].filter((address) => isKnown(book, { address, kind: PlaceKind.Category }));
}

export function pathOfPlace(
    { address, kind }: CataloguePlace,
    { places }: Pick<CatalogueBook, 'places'>,
): string {
    const known = places[kind].find((place) => place.address === address);
    return routes[kind](known ?? { address });
}

export function placeOfPath(
    path: string,
    book: CatalogueBook,
): CataloguePlace | null {
    const segments = path.split('/').filter(Boolean).map(decodeURIComponent);
    const folder = `/${segments[0] ?? ''}`;
    const kind = Object.values(PlaceKind).find(
        (one) => folders[one] === folder,
    );
    const address = segments.length > 1 ? segments.at(-1) : undefined;
    if (kind === undefined || address === undefined) {
        return null;
    }
    const known = book.places[kind].find((place) => isPlacedAt(place, address));
    return known === undefined ? null : { address: known.address, kind };
}

export function isFixed({ place }: Pick<Selection, 'place'>): boolean {
    return place !== null && FIXED_KINDS.has(place.kind);
}

export function isPlaceOfLabel(
    label: DishLabel,
    place: CataloguePlace | null,
): boolean {
    const own = LABEL_PLACES[label];
    return place?.kind === own.kind && place.address === own.address;
}

export const EVERYTHING: Selection = {
    allergens: [],
    categories: [],
    ingredients: [],
    labels: [],
    place: null,
    word: '',
};

export function selectionOf(
    asked: SearchParams | URLSearchParams,
    place: CataloguePlace | null,
    book: CatalogueBook,
): Selection {
    const parameters = asked instanceof URLSearchParams ? asked : { ...asked };
    const values = loadValues(parameters);
    const lists = loadLists(parameters);
    const known = (kind: PlaceKind, chosen: readonly string[]): string[] => {
        const found = chosen.filter((address) =>
            isKnown(book, { address, kind }),
        );
        return found.length === 0 && place?.kind === kind
            ? [place.address]
            : found;
    };
    const both = (name: keyof typeof LIST_PARSERS): string[] => [
        ...new Set([...values[name], ...lists[name]]),
    ];
    const labels = both('labels');
    return {
        allergens: known(PlaceKind.Allergen, both('allergens')).filter(
            (address) =>
                place?.kind !== PlaceKind.Allergen || place.address !== address,
        ),
        categories: known(
            PlaceKind.Category,
            currentCategories(book, both('categories')),
        ),
        ingredients: known(PlaceKind.Ingredient, both('ingredients')),
        labels: LABELS.filter(
            (label) =>
                labels.includes(LABEL_PLACES[label].address) &&
                !isPlaceOfLabel(label, place),
        ),
        place,
        word: cleanWord(values.word),
    };
}

export function askedPage(asked: SearchParams): number {
    return Math.max(1, loadValues({ ...asked }).page);
}

export function selectionAt(address: string, book: CatalogueBook): Selection {
    const { pathname, searchParams } = new URL(address, ANY_SITE);
    return selectionOf(searchParams, placeOfPath(pathname, book), book);
}

function pageOf({
    categories,
    ingredients,
    place,
}: Selection): CataloguePlace | null {
    if (place !== null && isFixed({ place })) {
        return place;
    }
    const [category] = categories;
    if (categories.length === 1 && category !== undefined) {
        return { address: category, kind: PlaceKind.Category };
    }
    return categories.length === 0 &&
        place?.kind === PlaceKind.Ingredient &&
        isSameList(ingredients, [place.address])
        ? place
        : null;
}

export function addressOfSelection(
    selection: Selection,
    book: Pick<CatalogueBook, 'orderPage' | 'places'>,
    page = 1,
): string {
    const own = pageOf(selection);
    const { allergens, categories, ingredients, labels, word } = selection;
    return serialize(own === null ? book.orderPage : pathOfPlace(own, book), {
        allergens: [...allergens],
        categories: own?.kind === PlaceKind.Category ? [] : [...categories],
        ingredients: own?.kind === PlaceKind.Ingredient ? [] : [...ingredients],
        labels: labels.map((label) => LABEL_PLACES[label].address),
        page,
        word,
    });
}

export function inCategories(
    { word }: Pick<Selection, 'word'>,
    categories: readonly string[],
): Selection {
    return { ...EVERYTHING, categories, word };
}

function pathOf(address: string): string {
    const { pathname } = new URL(address, ANY_SITE);
    return decodeURIComponent(pathname).replaceAll(/^\/+|\/+$/g, '');
}

export function rightAddress(
    asked: { readonly parameters: SearchParams; readonly path: string },
    selection: Selection,
    book: Pick<CatalogueBook, 'orderPage' | 'places'>,
    pages: number,
): string | null {
    const page = Math.min(askedPage(asked.parameters), pages);
    const right = new URL(addressOfSelection(selection, book, page), ANY_SITE);
    const names: readonly string[] = Object.values(KEYS);
    const listNames: readonly string[] = Object.values(LIST_KEYS);
    const isRight =
        pathOf(asked.path) === pathOf(right.pathname) &&
        listNames.every((name) => asked.parameters[name] === undefined) &&
        names.every(
            (name) =>
                (asked.parameters[name] ?? '') ===
                (right.searchParams.get(name) ?? ''),
        );
    if (isRight) {
        return null;
    }
    for (const [name, value] of Object.entries(asked.parameters)) {
        if (!names.includes(name) && !listNames.includes(name)) {
            for (const one of [value ?? []].flat()) {
                right.searchParams.append(name, one);
            }
        }
    }
    return `${right.pathname}${right.search}`;
}
