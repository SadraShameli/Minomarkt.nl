import type {
    Category,
    Dish,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';

import { wordsOfName, wordsOfText } from './dish-words.ts';

const LONGEST_CONTENT = 4000;
const EXCERPT_WORDS = 24;
const WEIGHT = 2;

export const ListGroup = {
    Dishes: 'products',
    Packages: 'bundles',
    Articles: 'articles',
    Pages: 'pages',
} as const;

export type ListGroup = (typeof ListGroup)[keyof typeof ListGroup];

export const GROUP_TITLES: Readonly<Record<ListGroup, string>> = {
    [ListGroup.Dishes]: 'Gerechten',
    [ListGroup.Packages]: 'Pakketten',
    [ListGroup.Articles]: 'Kennisbank',
    [ListGroup.Pages]: 'Pagina’s',
};

export type ListDocument = {
    id: string;
    group: ListGroup;
    groupTitle: string;
    title: string;
    dishName: string;
    titleWords: string[];
    excerpt: string;
    excerptWords: string[];
    content: string;
    categories: string[];
    categoryWords: string[];
    url: string;
    image: string | null;
    weight: number;
    salesRank: number | null;
};

interface Source {
    readonly address: string;
    readonly categories: readonly string[];
    readonly group: ListGroup;
    readonly id: string;
    readonly image: string | null;
    readonly name: string;
    readonly salesRank: number | null;
    readonly summary: string;
    readonly text: string;
}

export function shortened(text: string): string {
    const words = text.split(/\s+/).filter(Boolean);
    return words.length > EXCERPT_WORDS
        ? `${words.slice(0, EXCERPT_WORDS).join(' ')}…`
        : words.join(' ');
}

export function contentOf(text: string): string {
    return text.trim().slice(0, LONGEST_CONTENT);
}

export function sortedNames(names: readonly string[]): string[] {
    return [...new Set(names)].toSorted((one, other) =>
        one.localeCompare(other, 'nl'),
    );
}

function joined({ others, parts }: ReturnType<typeof wordsOfName>): string[] {
    return [...parts, ...others];
}

function toDocument(source: Source): ListDocument {
    const { group, name, summary, text } = source;
    const groupTitle = GROUP_TITLES[group];
    const categories = sortedNames(source.categories);
    return {
        id: source.id,
        group,
        groupTitle,
        title: name,
        dishName: name,
        titleWords: joined(wordsOfName(name)),
        excerpt: summary || shortened(text),
        excerptWords: joined(wordsOfText(summary)),
        content: contentOf(text) || contentOf(summary),
        categories,
        categoryWords: joined(
            wordsOfText([...categories, groupTitle].join(' ')),
        ),
        url: source.address,
        image: source.image,
        weight: WEIGHT,
        salesRank: source.salesRank,
    };
}

function firstFilled(...texts: readonly string[]): string {
    return texts.map((text) => text.trim()).find(Boolean) ?? '';
}

function dishDocument(
    dish: Dish,
    categories: ReadonlyMap<string, Category>,
): ListDocument {
    return toDocument({
        address: `/product/${dish.address}/`,
        categories: [
            ...dish.categoryIds.flatMap(
                (id) => categories.get(id)?.name ?? [],
            ),
            ...dish.terms.map(({ name }) => name),
            ...dish.tags.map(({ name }) => name),
        ],
        group: ListGroup.Dishes,
        id: dish.id,
        image: dish.photo?.address ?? null,
        name: dish.name,
        salesRank: dish.salesRank,
        summary: firstFilled(dish.text, dish.searchDescription),
        text: dish.description,
    });
}

function packageDocument(one: Package): ListDocument {
    return toDocument({
        address: `/pakketten/${one.address}/`,
        categories: [],
        group: ListGroup.Packages,
        id: one.id,
        image: (one.squarePhoto ?? one.photo)?.address ?? null,
        name: one.name,
        salesRank: one.salesRank,
        summary: firstFilled(
            one.description,
            one.subtitle,
            one.searchDescription,
        ),
        text: '',
    });
}

export function menuDocuments({
    categories,
    dishes,
    packages,
}: Menu): ListDocument[] {
    const byId = new Map(
        categories.map((category) => [category.id, category]),
    );
    return [
        ...dishes
            .filter(({ hiddenFromList }) => !hiddenFromList)
            .map((dish) => dishDocument(dish, byId)),
        ...packages.map(packageDocument),
    ];
}
