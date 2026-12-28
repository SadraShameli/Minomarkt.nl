import type { Metadata } from 'next';

import { BUILD_ONLY } from '~/lib/build-only';
import { pathOf } from '~/lib/paths';
import { askedQuestion } from '~/server/asked-question';
import { ARTICLES_VIEWS } from '~/views/articles-views';
import { ContentPage } from '~/views/content-page';
import { describeContentPage } from '~/views/describe-content-page';

type Asked = PageProps<'/[locale]/~list/[question]/~articles/[...path]'>;

export function generateStaticParams() {
    return [{ path: [BUILD_ONLY], question: BUILD_ONLY }];
}

export async function generateMetadata({ params }: Asked): Promise<Metadata> {
    return describeContentPage(
        pathOf((await params).path),
        askedQuestion(params),
    );
}

export default async function AskedArticlesPage({ params }: Asked) {
    return (
        <ContentPage
            address={pathOf((await params).path)}
            searchParams={askedQuestion(params)}
            views={ARTICLES_VIEWS}
        />
    );
}
