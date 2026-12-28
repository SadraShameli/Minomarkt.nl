import type { Metadata } from 'next';
import type { SearchParams } from 'nuqs/server';

import {
    closedMetadata,
    contentPageMetadata,
    hasOwnHead,
    menuBoardMetadata,
    missingMetadata,
    topicMetadata,
} from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { askedPage } from '~/features/menu/catalogue/selection';
import { mapPaths } from '~/lib/page-paths';
import { readArticles, readTopics } from '~/server/content/articles';
import { readPage } from '~/server/content/pages';

import {
    articlesAddress,
    articlesListOf,
    askedArticles,
} from './knowledge-base/list-address';
import { readMetadataFacts } from './parts/metadata-facts';
import { wordsOf } from './parts/page-words';

const MENU_BOARD = 'menu-board';
const KNOWLEDGE_BASE = 'knowledge-base';
const ORDER_PAGE = 'product-overview';

async function readAskedTopic(searchParams: Promise<SearchParams>) {
    const asked = askedArticles(await searchParams).topic;
    const topic =
        asked === ''
            ? undefined
            : (await readTopics()).find(({ address }) => address === asked);
    return topic !== undefined && hasOwnHead(topic) ? topic : null;
}

async function readPageNumber(
    slugs: readonly string[],
    searchParams: Promise<SearchParams>,
): Promise<number> {
    if (slugs.includes(ORDER_PAGE)) {
        return askedPage(await searchParams);
    }
    if (!slugs.includes(KNOWLEDGE_BASE)) {
        return 1;
    }
    const [asked, articles, topics] = await Promise.all([
        searchParams,
        readArticles(),
        readTopics(),
    ]);
    return articlesListOf({
        address: '',
        allLabel: '',
        articles,
        asked: askedArticles(asked),
        found: articles,
        topics,
    }).question.page;
}

export async function describeContentPage(
    address: string,
    searchParams: Promise<SearchParams>,
): Promise<Metadata> {
    const [page, facts] = await Promise.all([
        readPage(address),
        readMetadataFacts(),
    ]);
    if (page === null) {
        return missingMetadata(await readInLanguage());
    }
    if (page.needsPassword) {
        return closedMetadata(page.title);
    }
    const words = wordsOf(page);
    const slugs = page.blocks.map(({ blockType }) => blockType);
    if (slugs.includes(MENU_BOARD)) {
        return menuBoardMetadata(page, words, facts);
    }
    const pageNumber = await readPageNumber(slugs, searchParams);
    const topic = slugs.includes(KNOWLEDGE_BASE)
        ? await readAskedTopic(searchParams)
        : null;
    if (topic !== null) {
        const shown = {
            ...topic,
            paths: mapPaths(page.paths ?? { nl: page.address }, (path) =>
                articlesAddress(path, { topic: topic.address }),
            ),
        };
        return topicMetadata(shown, page, words, facts, pageNumber);
    }
    return contentPageMetadata(page, words, facts, pageNumber);
}
