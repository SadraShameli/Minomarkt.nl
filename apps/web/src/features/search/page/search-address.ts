import { ListGroup } from '@minomarkt/shared/values/search';
import type { SearchParams } from 'nuqs/server';

import type { SearchResults } from '~/features/search/search-results';
import { cleanWord } from '~/lib/clean-word';
import { Parameter } from '~/lib/parameters';
import { plainText } from '~/lib/plain-words';
import { routes } from '~/lib/routes';

export const SearchParameter = {
    Kind: Parameter.Kind,
    Page: Parameter.Page,
    Word: Parameter.Word,
} as const;

const KIND_VALUES: Readonly<Record<ListGroup, string>> = {
    [ListGroup.Dishes]: 'gerecht',
    [ListGroup.Packages]: 'pakket',
    [ListGroup.Articles]: 'artikel',
    [ListGroup.Pages]: 'pagina',
};

const CARDS_IN_ROW = 4;
const GROUPS = Object.values(ListGroup);

export interface AskedSearch {
    readonly group: ListGroup | null;
    readonly page: number;
    readonly word: string;
}

export interface ResultPage<Result> {
    readonly early: readonly Result[];
    readonly late: readonly Result[];
    readonly page: number;
    readonly pages: number;
    readonly shown: readonly Result[];
}

function firstOf(value: string | string[] | undefined): string {
    return (Array.isArray(value) ? value[0] : value) ?? '';
}

export function countOf({
    articles,
    dishes,
    packages,
    pages,
}: SearchResults): number {
    return articles.length + dishes.length + packages.length + pages.length;
}

export function kindValue(group: ListGroup): string {
    return KIND_VALUES[group];
}

export function askedSearch(asked: SearchParams): AskedSearch {
    const kind = firstOf(asked[SearchParameter.Kind]);
    const page = Number(firstOf(asked[SearchParameter.Page]));
    return {
        group: GROUPS.find((group) => KIND_VALUES[group] === kind) ?? null,
        page: Number.isSafeInteger(page) && page > 0 ? page : 1,
        word: cleanWord(firstOf(asked[SearchParameter.Word])),
    };
}

export function searchAddress({
    group = null,
    page = 1,
    word,
}: Partial<AskedSearch> & Pick<AskedSearch, 'word'>): string {
    const parameters = new URLSearchParams();
    if (word !== '') {
        parameters.set(SearchParameter.Word, word);
    }
    if (group !== null) {
        parameters.set(SearchParameter.Kind, KIND_VALUES[group]);
    }
    if (page > 1) {
        parameters.set(SearchParameter.Page, String(page));
    }
    const question = parameters.toString();
    return question === '' ? routes.search : `${routes.search}?${question}`;
}

export function groupsInOrder(
    counts: Readonly<Record<ListGroup, number>>,
    pageNames: readonly string[],
    word: string,
): ListGroup[] {
    const filled = GROUPS.filter((group) => counts[group] > 0);
    const asked = plainText(word.trim());
    const namesPage = pageNames.some((name) => plainText(name) === asked);
    return namesPage
        ? [
              ListGroup.Pages,
              ...filled.filter((group) => group !== ListGroup.Pages),
          ]
        : filled;
}

export function pageOf<Result>(
    results: readonly Result[],
    askedPage: number,
    perPage: number,
): ResultPage<Result> {
    const pages = Math.max(1, Math.ceil(results.length / perPage));
    const page = Math.min(pages, Math.max(1, askedPage));
    const start = (page - 1) * perPage;
    const shown = results.slice(start, start + perPage);
    const before = start % CARDS_IN_ROW;
    const after = (start + perPage) % CARDS_IN_ROW;
    return {
        early: results.slice(start - before, start),
        late: page < pages && after > 0 ? shown.slice(-after) : [],
        page,
        pages,
        shown,
    };
}
