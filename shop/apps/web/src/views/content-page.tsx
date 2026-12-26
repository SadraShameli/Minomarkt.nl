import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import {
    closedMetadata,
    contentPageMetadata,
    menuBoardMetadata,
    missingMetadata,
} from '~/features/findability';
import { MISSING_PAGE } from '~/lib/missing-page';
import { askedPage } from '~/features/menu/catalogue/selection';
import {
    type OpenPage,
    type PageView,
    readPage,
    readPageLinks,
} from '~/server/content';
import { readOpenedPage } from '~/server/page-password';

import { BlockBoundary } from './block-boundary';
import { pickView, VIEWS } from './index';
import { PageRecords } from './page-records';
import { readMetadataFacts } from './parts/metadata-facts';
import { wordsOf } from './parts/page-words';
import { PasswordView } from './password/password-view';
import type { SearchParams } from './types';

const MissingView = dynamic(async () =>
    (await import('./missing/missing-view')).MissingView,
);

const MENU_BOARD = 'menu-board';
const LIST_BLOCKS: readonly string[] = ['knowledge-base', 'product-overview'];

const readShownPage = cache(
    async (address: string): Promise<PageView | null> => {
        const page = await readPage(address);
        return page?.needsPassword
            ? ((await readOpenedPage(page)) ?? page)
            : page;
    },
);

export async function describeContentPage(
    address: string,
    searchParams: SearchParams,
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
    const pageNumber = slugs.some((slug) => LIST_BLOCKS.includes(slug))
        ? askedPage(await searchParams)
        : 1;
    return contentPageMetadata(page, words, facts, pageNumber);
}

export async function OpenPageView({
    page,
    searchParams,
}: {
    readonly page: OpenPage;
    readonly searchParams: SearchParams;
}) {
    const View = VIEWS[pickView(page, await readPageLinks())];
    return <View page={page} searchParams={searchParams} />;
}

export async function ContentPage({
    address,
    searchParams,
}: {
    readonly address: string;
    readonly searchParams: SearchParams;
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
                <PasswordView address={page.address} />
            ) : (
                <OpenPageView page={page} searchParams={searchParams} />
            )}
            <BlockBoundary name="page-records">
                <PageRecords address={page.address} />
            </BlockBoundary>
        </main>
    );
}
