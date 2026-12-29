import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { FoundKind, type SearchPage } from '@minomarkt/shared/shapes/search';
import type { Locale } from '@minomarkt/shared/values/locale';
import { ListGroup } from '@minomarkt/shared/values/search';
import { getLocale } from 'next-intl/server';

import { plainText } from '~/lib/plain-words';
import { readSearchPages } from '~/server/content/search-pages';
import { searchShop } from '~/server/shop';

import type { FoundDocument } from './search-algolia';

const LONGEST_WORD = 30;
const MOST_SIGNS = 100;
const LETTERS_AND_NUMBERS = /[\p{Letter}\p{Mark}\p{Number}]+/gu;

function kindOf(kinds: readonly ListGroup[]): FoundKind | null {
    if (!kinds.includes(ListGroup.Packages)) {
        return FoundKind.Dish;
    }
    return kinds.includes(ListGroup.Dishes) ? null : FoundKind.Package;
}

async function searchDishes(
    word: string,
    kinds: readonly ListGroup[],
): Promise<FoundDocument[]> {
    if (
        !kinds.includes(ListGroup.Dishes) &&
        !kinds.includes(ListGroup.Packages)
    ) {
        return [];
    }
    const found = await searchShop({ kind: kindOf(kinds), word });
    if (isProblem(found)) {
        throw new Error(`Our own search gave no answer: ${found.code}.`);
    }
    return [
        ...found.dishIds.map((id) => ({ group: ListGroup.Dishes, id })),
        ...found.packageIds.map((id) => ({ group: ListGroup.Packages, id })),
    ];
}

function hasWords(
    { summary, text, title, topics }: SearchPage,
    words: readonly string[],
): boolean {
    const fields = [title, summary, text, ...topics].map((field) =>
        plainText(field),
    );
    return words.every((word) =>
        fields.some((field) => field.includes(plainText(word))),
    );
}

function articlesFirst(locale: Locale) {
    return (one: SearchPage, other: SearchPage): number =>
        one.group.localeCompare(other.group) ||
        one.title.localeCompare(other.title, locale);
}

async function searchPages(
    words: readonly string[],
    kinds: readonly ListGroup[],
): Promise<SearchPage[]> {
    if (
        !kinds.includes(ListGroup.Articles) &&
        !kinds.includes(ListGroup.Pages)
    ) {
        return [];
    }
    const [pages, locale] = await Promise.all([readSearchPages(), getLocale()]);
    return pages
        .filter((page) => kinds.includes(page.group) && hasWords(page, words))
        .toSorted(articlesFirst(locale));
}

export async function searchOurselves(
    word: string,
    kinds: readonly ListGroup[] = Object.values(ListGroup),
): Promise<FoundDocument[]> {
    const words = word.match(LETTERS_AND_NUMBERS) ?? [];
    if (
        word.length > MOST_SIGNS ||
        words.length === 0 ||
        words.some(({ length }) => length > LONGEST_WORD)
    ) {
        return [];
    }
    const [dishes, pages] = await Promise.all([
        searchDishes(word, kinds),
        searchPages(words, kinds),
    ]);
    const asked = plainText(word.trim());
    const isAsked = ({ title }: SearchPage): boolean =>
        plainText(title) === asked;
    return [
        ...pages.filter(isAsked),
        ...dishes,
        ...pages.filter((page) => !isAsked(page)),
    ].map(({ group, id }) => ({ group, id }));
}
