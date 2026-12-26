import 'server-only';

import { isProblem } from '@minomarkt/shared/shapes/answers';
import { FoundKind, ListGroup } from '@minomarkt/shared/shapes/search';

import { searchContent } from '~/server/content';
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

async function searchPages(
    words: readonly string[],
    kinds: readonly ListGroup[],
): Promise<FoundDocument[]> {
    if (
        !kinds.includes(ListGroup.Articles) &&
        !kinds.includes(ListGroup.Pages)
    ) {
        return [];
    }
    return (await searchContent(words))
        .map(({ collection, id }) => ({
            group: collection,
            id: `${collection}-${id}`,
        }))
        .filter(({ group }) => kinds.includes(group));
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
    const found = await Promise.all([
        searchDishes(word, kinds),
        searchPages(words, kinds),
    ]);
    return found.flat();
}
