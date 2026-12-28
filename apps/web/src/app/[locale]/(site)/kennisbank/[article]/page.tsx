import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { LinkKind } from '~/content/fields/link';
import { articleMetadata, missingMetadata } from '~/features/findability';
import { readInLanguage } from '~/features/findability/read-in-language';
import { BUILD_ONLY } from '~/lib/build-only';
import { addressOf } from '~/server/content-address';
import { readArticle } from '~/server/content/article';
import { ArticleView } from '~/views/article/article-view';
import { BlockBoundary } from '~/views/block-boundary';
import { ArticleRecords } from '~/views/page-records';
import { readMetadataFacts } from '~/views/parts/metadata-facts';

async function readShownArticle(
    params: PageProps<'/[locale]/kennisbank/[article]'>['params'],
) {
    const { article } = await params;
    return readArticle(addressOf(LinkKind.Article, article));
}

export const prefetch = 'partial';

export function generateStaticParams() {
    return [{ article: BUILD_ONLY }];
}

export async function generateMetadata({
    params,
}: PageProps<'/[locale]/kennisbank/[article]'>): Promise<Metadata> {
    const article = await readShownArticle(params);
    return article === null
        ? missingMetadata(await readInLanguage())
        : articleMetadata(article, await readMetadataFacts());
}

export default async function ArticlePage({
    params,
    searchParams,
}: PageProps<'/[locale]/kennisbank/[article]'>) {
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
