import type { Metadata } from 'next';

import { BUILD_ONLY } from '~/lib/build-only';
import { NOTHING_ASKED } from '~/lib/list-question';
import { pathOf } from '~/lib/paths';
import { ARTICLES_VIEWS } from '~/views/articles-views';
import { ContentPage } from '~/views/content-page';
import { describeContentPage } from '~/views/describe-content-page';

type Kept = PageProps<'/[locale]/~articles/[...path]'>;

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY] }];
}

export async function generateMetadata({ params }: Kept): Promise<Metadata> {
    return describeContentPage(pathOf((await params).path), NOTHING_ASKED);
}

export default async function KeptArticlesPage({ params }: Kept) {
    return (
        <ContentPage
            address={pathOf((await params).path)}
            searchParams={NOTHING_ASKED}
            views={ARTICLES_VIEWS}
        />
    );
}
