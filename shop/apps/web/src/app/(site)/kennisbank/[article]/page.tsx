import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { LinkKind } from '~/content/fields/link';
import { articleMetadata, missingMetadata } from '~/features/findability';
import { readArticle } from '~/server/content';
import { addressOf } from '~/server/content-address';
import { ArticleView } from '~/views/article/article-view';
import { BlockBoundary } from '~/views/block-boundary';
import { ArticleRecords } from '~/views/page-records';
import { readMetadataFacts } from '~/views/parts/metadata-facts';
import type { SearchParams } from '~/views/types';

interface ArticlePageProps {
    readonly params: Promise<{ readonly article: string }>;
    readonly searchParams: SearchParams;
}

async function readShownArticle(params: ArticlePageProps['params']) {
    const { article } = await params;
    return readArticle(addressOf(LinkKind.Article, article));
}

export async function generateMetadata({
    params,
}: ArticlePageProps): Promise<Metadata> {
    const article = await readShownArticle(params);
    return article === null
        ? missingMetadata()
        : articleMetadata(article, await readMetadataFacts());
}

export default async function ArticlePage({
    params,
    searchParams,
}: ArticlePageProps) {
    const article = await readShownArticle(params);
    if (article === null) {
        notFound();
    }
    return (
        <main>
            <ArticleView article={article} searchParams={searchParams} />
            <BlockBoundary name="article-records">
                <ArticleRecords article={article} />
            </BlockBoundary>
        </main>
    );
}
