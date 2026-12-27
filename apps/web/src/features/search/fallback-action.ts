'use server';

import { captureRepeated } from '@minomarkt/observability/logger';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import {
    type SearchPage,
    SearchQuestion,
} from '@minomarkt/shared/shapes/search';
import { ListGroup } from '@minomarkt/shared/values/search';
import * as z from 'zod';

import { routes } from '~/lib/routes';
import { readSearchPages } from '~/server/content/search-pages';
import { readMenu } from '~/server/shop';

import {
    type FoundDocument,
    type ListAtAlgolia,
    readListAtAlgolia,
} from './server/search-algolia';
import { searchOurselves } from './server/search-fallback';

const MOST_HITS = 20;

const Question = z.object({
    most: z.int().min(1).max(MOST_HITS),
    word: SearchQuestion.shape.word,
});

export interface SearchHit {
    readonly excerpt: string;
    readonly group: ListGroup;
    readonly image: string | null;
    readonly objectID: string;
    readonly title: string;
    readonly url: string;
}

export interface FallbackAnswer {
    readonly hits: readonly SearchHit[] | null;
    readonly list: ListAtAlgolia | null;
}

function hitOfPage(page: SearchPage): SearchHit {
    return {
        excerpt: page.summary,
        group: page.group,
        image: page.image,
        objectID: page.id,
        title: page.title,
        url: page.address,
    };
}

async function readHits(
    found: readonly FoundDocument[],
): Promise<Map<string, SearchHit>> {
    const wanted = new Set(found.map(({ group }) => group));
    const hits: SearchHit[] = [];
    if (wanted.has(ListGroup.Dishes) || wanted.has(ListGroup.Packages)) {
        const menu = await readMenu();
        if (isProblem(menu)) {
            throw new Error('The menu gave no answer.');
        }
        hits.push(
            ...menu.dishes.map((dish) => ({
                excerpt: dish.text,
                group: ListGroup.Dishes,
                image: dish.photo?.address ?? null,
                objectID: dish.id,
                title: dish.name,
                url: routes.dish(dish),
            })),
            ...menu.packages.map((one) => ({
                excerpt: one.description || one.subtitle,
                group: ListGroup.Packages,
                image: (one.squarePhoto ?? one.photo)?.address ?? null,
                objectID: one.id,
                title: one.name,
                url: routes.package(one),
            })),
        );
    }
    if (wanted.has(ListGroup.Articles) || wanted.has(ListGroup.Pages)) {
        hits.push(...(await readSearchPages()).map(hitOfPage));
    }
    return new Map(hits.map((hit) => [hit.objectID, hit]));
}

async function searchHits(input: unknown): Promise<SearchHit[] | null> {
    const question = Question.safeParse(input);
    if (!question.success) {
        return [];
    }
    const { most, word } = question.data;
    try {
        const found = await searchOurselves(word.toLowerCase());
        const hits = await readHits(found);
        return found.flatMap(({ id }) => hits.get(id) ?? []).slice(0, most);
    } catch (error) {
        const reason = error instanceof Error ? error.name : 'unknown';
        captureRepeated(new Error(`Our own search did not answer: ${reason}`), {
            tag: 'search',
        });
        return null;
    }
}

export async function askFallback(question: unknown): Promise<FallbackAnswer> {
    const [hits, list] = await Promise.all([
        searchHits(question),
        readListAtAlgolia().catch(() => null),
    ]);
    return { hits, list };
}
