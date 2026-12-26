import { z } from 'zod';

import { readEnvironment } from '../../environment.ts';
import {
    contentOf,
    GROUP_TITLES,
    type ListDocument,
    ListGroup,
    shortened,
    sortedNames,
} from './dish-document.ts';

export const PAGE_PREFIX = 'page:';

const LONGEST_ANSWER_MS = 10_000;
const WEIGHTS = { [ListGroup.Articles]: 1.5, [ListGroup.Pages]: 1 } as const;

const PageRecord = z.object({
    id: z.string().min(1),
    group: z.enum([ListGroup.Articles, ListGroup.Pages]),
    title: z.string().min(1),
    summary: z.string(),
    text: z.string(),
    topics: z.array(z.string()),
    address: z.string().startsWith('/'),
    image: z.string().nullable(),
});
type PageRecord = z.infer<typeof PageRecord>;

function toDocument(page: PageRecord): ListDocument {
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
    const { SITE_KEY, SITE_URL } = readEnvironment();
    const answer = await fetch(new URL('/internal/search-pages', SITE_URL), {
        headers: { 'x-site-key': SITE_KEY },
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (!answer.ok) {
        throw new Error(`The site gave no pages: ${answer.status}.`);
    }
    return z.array(PageRecord).parse(await answer.json()).map(toDocument);
}
