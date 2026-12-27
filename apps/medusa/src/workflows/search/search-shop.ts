import type { MedusaContainer, SearchOptions } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import {
    FoundKind,
    type SearchFound,
    type SearchQuestion,
} from '@minomarkt/shared/shapes/search';
import { ListGroup } from '@minomarkt/shared/values/search';
import { z } from 'zod';

import { EXACT_WORDS } from './index-settings';
import { SearchList } from './search-lists';

const LONGEST_WORD = 30;
const MOST_FOUND = 1000;
const SIGN_THAT_COUNTS = /[\p{Letter}\p{Number}]/u;
const BETWEEN_WORDS = /[^\p{Letter}\p{Number}]+/u;

const GROUPS: Readonly<Record<FoundKind, ListGroup>> = {
    [FoundKind.Dish]: ListGroup.Dishes,
    [FoundKind.Package]: ListGroup.Packages,
};

const EVERY_WORD: SearchOptions = { match_strategy: 'last' };
const WRONG_SPELLING: SearchOptions = {
    match_strategy: 'last',
    typo_tolerance: true,
};
const ANY_WORD: SearchOptions = { match_strategy: 'any' };

const Found = z.object({ id: z.string(), group: z.enum(ListGroup) });
type Found = z.infer<typeof Found>;

function mayBeGuessed(words: readonly string[]): boolean {
    return !EXACT_WORDS.some((exact) => words.includes(exact));
}

async function ask(
    scope: MedusaContainer,
    { kind, word }: SearchQuestion,
    options: SearchOptions,
): Promise<Found[]> {
    const { hits } = await scope.resolve(Modules.SEARCH).search({
        entity: SearchList.Dishes,
        fields: ['id', 'group'],
        filters: {
            q: word,
            ...(kind === null ? {} : { group: GROUPS[kind] }),
        },
        pagination: {
            take: MOST_FOUND,
            order: { _score: 'DESC', salesRank: 'ASC' },
        },
        search_options: options,
    });
    return hits.map(({ document }) => Found.parse(document));
}

function idsOf(found: readonly Found[], group: ListGroup): string[] {
    return found.filter((one) => one.group === group).map(({ id }) => id);
}

export async function searchShop(
    scope: MedusaContainer,
    question: SearchQuestion,
): Promise<SearchFound> {
    const words = question.word.toLowerCase().split(BETWEEN_WORDS);
    const isTooLong = words.some((word) => word.length > LONGEST_WORD);
    if (isTooLong || !SIGN_THAT_COUNTS.test(question.word)) {
        return { dishIds: [], packageIds: [] };
    }
    const turns = [
        EVERY_WORD,
        ...(mayBeGuessed(words) ? [WRONG_SPELLING] : []),
        ANY_WORD,
    ];
    let found: Found[] = [];
    for (const options of turns) {
        found = await ask(scope, question, options);
        if (found.length > 0) {
            break;
        }
    }
    return {
        dishIds: idsOf(found, ListGroup.Dishes),
        packageIds: idsOf(found, ListGroup.Packages),
    };
}
