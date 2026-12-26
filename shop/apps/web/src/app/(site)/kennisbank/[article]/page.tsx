import { notFound } from 'next/navigation';

import { LinkKind } from '~/content/fields/link';
import { readArticle } from '~/server/content';
import { addressOf } from '~/server/content-address';
import { ArticleView } from '~/views/article/article-view';
import type { SearchParams } from '~/views/types';

interface ArticlePageProps {
    readonly params: Promise<{ readonly article: string }>;
    readonly searchParams: SearchParams;
}

export default async function ArticlePage({
    params,
    searchParams,
}: ArticlePageProps) {
    const { article: name } = await params;
    const article = await readArticle(addressOf(LinkKind.Article, name));
    if (article === null) {
        notFound();
    }
    return (
        <main>
            <ArticleView article={article} searchParams={searchParams} />
        </main>
    );
}
