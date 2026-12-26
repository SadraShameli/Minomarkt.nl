import { isProblem } from '@minomarkt/shared/shapes/answers';
import type { Metadata } from 'next';
import dynamic from 'next/dynamic';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { environment } from '~/environment';
import {
    closedMetadata,
    contentPageMetadata,
    menuBoardMetadata,
    missingMetadata,
} from '~/features/findability';
import { MISSING_PAGE } from '~/lib/missing-page';
import {
    type OpenPage,
    type PageView,
    readPage,
    readPageLinks,
    readSite,
    type TextView,
} from '~/server/content';
import { plainText } from '~/server/content-view';
import { readOpenedPage } from '~/server/page-password';
import { readSettings } from '~/server/shop';

import { pickView, VIEWS } from './index';
import { PasswordView } from './password/password-view';
import type { SearchParams } from './types';

const MissingView = dynamic(async () =>
    (await import('./missing/missing-view')).MissingView,
);

const MENU_BOARD = 'menu-board';
const NO_PLACE = { city: '', locality: '' } as const;

const readShownPage = cache(
    async (address: string): Promise<PageView | null> => {
        const page = await readPage(address);
        return page?.needsPassword
            ? ((await readOpenedPage(page)) ?? page)
            : page;
    },
);

function isText(value: unknown): value is TextView {
    return typeof value === 'object' && value !== null && 'root' in value;
}

function wordsOf({ blocks, text }: Pick<OpenPage, 'blocks' | 'text'>): string {
    return [text, ...blocks.map((block) => block.text)]
        .map((part) => {
            if (isText(part)) {
                return plainText(part.root);
            }
            return typeof part === 'string' ? part : '';
        })
        .join(' ');
}

export async function describeContentPage(address: string): Promise<Metadata> {
    const page = await readPage(address);
    if (page === null) {
        return missingMetadata();
    }
    if (page.needsPassword) {
        return closedMetadata(page.title);
    }
    const [settings, site] = await Promise.all([readSettings(), readSite()]);
    const describe = page.blocks.some(
        ({ blockType }) => blockType === MENU_BOARD,
    )
        ? menuBoardMetadata
        : contentPageMetadata;
    return describe(page, wordsOf(page), {
        place: isProblem(settings) ? NO_PLACE : settings.company.address,
        site,
        siteAddress: environment.SITE_ADDRESS,
    });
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
        </main>
    );
}
