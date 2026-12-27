import dynamic from 'next/dynamic';
import type { SearchParams } from 'nuqs/server';

import { MISSING_PAGE } from '~/lib/missing-page';
import { readPageLinks } from '~/server/content/page-links';
import type { OpenPage } from '~/server/content/pages';

import { pickView, VIEWS } from './index';
import { PageFrame } from './page-frame';

const MissingView = dynamic(
    async () => (await import('./missing/missing-view')).MissingView,
);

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

export function ContentPage({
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
    return (
        <PageFrame address={address}>
            {(page) => <OpenPageView page={page} searchParams={searchParams} />}
        </PageFrame>
    );
}
