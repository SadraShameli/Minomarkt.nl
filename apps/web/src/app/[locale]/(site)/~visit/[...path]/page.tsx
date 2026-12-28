import type { Metadata } from 'next';

import { BUILD_ONLY } from '~/lib/build-only';
import { pathOf } from '~/lib/paths';
import { ALL_VIEWS } from '~/views/all-views';
import { ContentPage } from '~/views/content-page';
import { describeContentPage } from '~/views/describe-content-page';

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY] }];
}

export async function generateMetadata({
    params,
    searchParams,
}: PageProps<'/[locale]/~visit/[...path]'>): Promise<Metadata> {
    return describeContentPage(pathOf((await params).path), searchParams);
}

export default async function PageForVisitor({
    params,
    searchParams,
}: PageProps<'/[locale]/~visit/[...path]'>) {
    return (
        <ContentPage
            address={pathOf((await params).path)}
            isForVisitor
            searchParams={searchParams}
            views={ALL_VIEWS}
        />
    );
}
