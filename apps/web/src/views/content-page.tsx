import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { notFound } from 'next/navigation';
import type { SearchParams } from 'nuqs/server';
import { cache } from 'react';

import { PartMessages } from '~/components/part-messages';
import {
    closedMetadata,
    contentPageMetadata,
    hasOwnHead,
    menuBoardMetadata,
    missingMetadata,
    topicMetadata,
} from '~/features/findability';
import { askedPage } from '~/features/menu/catalogue/selection';
import { MISSING_PAGE } from '~/lib/missing-page';
import { readTopics } from '~/server/content/articles';
import { readPageLinks } from '~/server/content/page-links';
import { type OpenPage, type PageView, readPage } from '~/server/content/pages';
import { readOpenedPage } from '~/server/page-password';

import { BlockBoundary } from './block-boundary';
import { pickView, VIEWS } from './index';
import { articlesAddress, askedArticles } from './knowledge-base/list-address';
import { PageRecords } from './page-records';
import { readMetadataFacts } from './parts/metadata-facts';
import { wordsOf } from './parts/page-words';
import { PasswordView } from './password/password-view';

const MissingView = dynamic(
    async () => (await import('./missing/missing-view')).MissingView,
);

const MENU_BOARD = 'menu-board';
const KNOWLEDGE_BASE = 'knowledge-base';
const LIST_BLOCKS: ReadonlySet<string> = new Set([
    KNOWLEDGE_BASE,
    'product-overview',
]);

const readShownPage = cache(
    async (address: string): Promise<PageView | null> => {
        const page = await readPage(address);
        return page?.needsPassword
            ? ((await readOpenedPage(page)) ?? page)
            : page;
    },
);

async function readAskedTopic(searchParams: Promise<SearchParams>) {
    const asked = askedArticles(await searchParams).topic;
    const topic =
        asked === ''
            ? undefined
            : (await readTopics()).find(({ address }) => address === asked);
    return topic !== undefined && hasOwnHead(topic) ? topic : null;
}

export async function describeContentPage(
    address: string,
    searchParams: Promise<SearchParams>,
): Promise<Metadata> {
    const page = await readPage(address);
    if (page === null) {
        return missingMetadata();
    }
    if (page.needsPassword) {
        return closedMetadata(page.title);
    }
    const facts = await readMetadataFacts();
    const words = wordsOf(page);
    const slugs = page.blocks.map(({ blockType }) => blockType);
    if (slugs.includes(MENU_BOARD)) {
        return menuBoardMetadata(page, words, facts);
    }
    const pageNumber = slugs.some((slug) => LIST_BLOCKS.has(slug))
        ? askedPage(await searchParams)
        : 1;
    const topic = slugs.includes(KNOWLEDGE_BASE)
        ? await readAskedTopic(searchParams)
        : null;
    if (topic !== null) {
        const shown = {
            ...topic,
            address: articlesAddress(address, { topic: topic.address }),
        };
        return topicMetadata(shown, page, words, facts, pageNumber);
    }
    return contentPageMetadata(page, words, facts, pageNumber);
}

export async function OpenPageView({
    page,
    searchParams,
}: {
    readonly page: OpenPage;
    readonly searchParams: Promise<SearchParams>;
}) {
    const View = VIEWS[pickView(page, await readPageLinks())];
    return <View page={page} searchParams={searchParams} />;
}

export async function ContentPage({
    address,
    searchParams,
}: {
    readonly address: string;
    readonly searchParams: Promise<SearchParams>;
}) {
    if (address === MISSING_PAGE) {
        return (
            <main>
                <MissingView />
            </main>
        );
    }
    const page = await readShownPage(address);
    if (page === null) {
        notFound();
    }
    return (
        <main>
            {page.needsPassword ? (
                <PartMessages parts={['pages']}>
                    <PasswordView address={page.address} />
                </PartMessages>
            ) : (
                <OpenPageView page={page} searchParams={searchParams} />
            )}
            <BlockBoundary name="page-records">
                <PageRecords address={page.address} />
            </BlockBoundary>
        </main>
    );
}
