import {
    GROUP_TITLES,
    ListGroup,
    SearchPage,
} from '@minomarkt/shared/shapes/search';
import { z } from 'zod';

import { askSite } from '~/lib/ask-site';

import {
    contentOf,
    type ListDocument,
    shortened,
    sortedNames,
} from './dish-document.ts';

export const PAGE_PREFIX = 'page:';

const WEIGHTS = { [ListGroup.Articles]: 1.5, [ListGroup.Pages]: 1 } as const;

function toDocument(page: SearchPage): ListDocument {
    return {
        id: `${PAGE_PREFIX}${page.id}`,
        group: page.group,
        groupTitle: GROUP_TITLES[page.group],
        title: page.title,
        dishName: '',
        titleWords: [],
        excerpt: page.summary.trim() || shortened(page.text),
        excerptWords: [],
        content: contentOf(page.text) || contentOf(page.summary),
        categories: sortedNames(page.topics),
        categoryWords: [],
        url: page.address,
        image: page.image,
        weight: WEIGHTS[page.group],
        salesRank: null,
    };
}

export async function readPageDocuments(): Promise<ListDocument[]> {
    const answer = await askSite('/internal/search-pages');
    return z
        .array(SearchPage)
        .parse(await answer.json())
        .map(toDocument);
}
