import { SearchPage } from '@minomarkt/shared/shapes/search';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { ListGroup } from '@minomarkt/shared/values/search';
import { z } from 'zod';

import { askSite } from '~/lib/ask-site';

import {
    contentOf,
    type ListDocument,
    shortened,
    sortedNames,
} from './dish-document';
import { GROUP_TITLES_IN } from './group-titles';

export const PAGE_PREFIX = 'page:';

const WEIGHTS = { [ListGroup.Articles]: 1.5, [ListGroup.Pages]: 1 } as const;

function toDocument(page: SearchPage, language: Locale): ListDocument {
    return {
        id: `${PAGE_PREFIX}${page.id}`,
        group: page.group,
        groupTitle: GROUP_TITLES_IN[language][page.group],
        title: page.title,
        dishName: '',
        titleWords: [],
        excerpt: page.summary.trim() || shortened(page.text),
        excerptWords: [],
        content: contentOf(page.text) || contentOf(page.summary),
        categories: sortedNames(page.topics, language),
        categoryWords: [],
        url: page.address,
        image: page.image,
        weight: WEIGHTS[page.group],
        salesRank: null,
    };
}

export async function readPageDocuments(
    language: Locale = DEFAULT_LOCALE,
): Promise<ListDocument[]> {
    const answer = await askSite('/internal/search-pages', { language });
    return z
        .array(SearchPage)
        .parse(await answer.json())
        .map((page) => toDocument(page, language));
}
