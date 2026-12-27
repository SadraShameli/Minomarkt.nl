import { shownAddress } from '@minomarkt/shared/placed';
import type {
    Category,
    Dish,
    Menu,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { ListGroup } from '@minomarkt/shared/shapes/search';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';

import { type ExtraWords, wordsOfName, wordsOfText } from './dish-words';
import { GROUP_TITLES_IN } from './group-titles';

const LONGEST_CONTENT = 4000;
const EXCERPT_WORDS = 24;
const WEIGHT = 2;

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

export function sortedNames(
    names: readonly string[],
    language: Locale,
): string[] {
    return [...new Set(names)].toSorted((one, other) =>
        one.localeCompare(other, language),
    );
}

function dutchWords(
    language: Locale,
    words: (text: string) => ExtraWords,
    text: string,
): string[] {
    if (language !== DEFAULT_LOCALE) {
        return [];
    }
    const { others, parts } = words(text);
    return [...parts, ...others];
}

function toDocument(source: Source, language: Locale): ListDocument {
    const { group, name, summary, text } = source;
    const groupTitle = GROUP_TITLES_IN[language][group];
    const categories = sortedNames(source.categories, language);
    return {
        id: source.id,
        group,
        groupTitle,
        title: name,
        dishName: name,
        titleWords: dutchWords(language, wordsOfName, name),
        excerpt: summary || shortened(text),
        excerptWords: dutchWords(language, wordsOfText, summary),
        content: contentOf(text) || contentOf(summary),
        categories,
        categoryWords:
            language === DEFAULT_LOCALE
                ? dutchWords(
                      language,
                      wordsOfText,
                      [...categories, groupTitle].join(' '),
                  )
                : [groupTitle],
        url: source.address,
        image: source.image,
        weight: WEIGHT,
        salesRank: source.salesRank,
    };
}

function firstFilled(...texts: readonly string[]): string {
    return texts.map((text) => text.trim()).find(Boolean) ?? '';
}

function dishSource(
    dish: Dish,
    categories: ReadonlyMap<string, Category>,
): Source {
    return {
        address: `/gerecht/${shownAddress(dish)}/`,
        categories: [
            ...dish.categoryIds.flatMap((id) => categories.get(id)?.name ?? []),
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
    };
}

function packageSource(one: Package): Source {
    return {
        address: `/pakketten/${shownAddress(one)}/`,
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
    };
}

export function menuDocuments(
    { categories, dishes, packages }: Menu,
    language: Locale = DEFAULT_LOCALE,
): ListDocument[] {
    const byId = new Map(categories.map((category) => [category.id, category]));
    return [
        ...dishes
            .filter(({ hiddenFromList }) => !hiddenFromList)
            .map((dish) => dishSource(dish, byId)),
        ...packages.map(packageSource),
    ].map((source) => toDocument(source, language));
}
