import type { SearchParams } from 'nuqs/server';

import { readPageLinks } from '~/server/content/page-links';
import type { OpenPage } from '~/server/content/pages';

import { pickView, VIEWS } from './index';
import { PageFrame } from './page-frame';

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
    return (
        <PageFrame address={address}>
            {(page) => <OpenPageView page={page} searchParams={searchParams} />}
        </PageFrame>
    );
}
