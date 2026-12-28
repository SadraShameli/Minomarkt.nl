import type { Metadata } from 'next';

import { BUILD_ONLY } from '~/lib/build-only';
import { NOTHING_ASKED } from '~/lib/list-question';
import { pathOf } from '~/lib/paths';
import { ContentPage } from '~/views/content-page';
import { describeContentPage } from '~/views/describe-content-page';
import { TEXT_VIEWS } from '~/views/text-views';

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY] }];
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/[...path]'>): Promise<Metadata> {
    return describeContentPage(pathOf((await params).path), NOTHING_ASKED);
}

export default async function PageOfPayload({
    params,
}: PageProps<'/[locale]/[...path]'>) {
    return (
        <ContentPage
            address={pathOf((await params).path)}
            searchParams={NOTHING_ASKED}
            views={TEXT_VIEWS}
        />
    );
}
