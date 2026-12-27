import { notFound } from 'next/navigation';
import { cache, type ReactNode } from 'react';

import { PartMessages } from '~/components/part-messages';
import { type OpenPage, type PageView, readPage } from '~/server/content/pages';
import { readOpenedPage } from '~/server/page-password';

import { BlockBoundary } from './block-boundary';
import { PageRecords } from './page-records';
import { PasswordView } from './password/on-demand';

const readShownPage = cache(
    async (address: string): Promise<PageView | null> => {
        const page = await readPage(address);
        return page?.needsPassword
            ? ((await readOpenedPage(page)) ?? page)
            : page;
    },
);

export async function PageFrame({
    address,
    children,
}: {
    readonly address: string;
    readonly children: (page: OpenPage) => ReactNode;
}) {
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
                children(page)
            )}
            <BlockBoundary name="page-records">
                <PageRecords address={page.address} />
            </BlockBoundary>
        </main>
    );
}
