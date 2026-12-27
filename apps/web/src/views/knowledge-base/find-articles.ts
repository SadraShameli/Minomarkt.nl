import 'server-only';

import { ListGroup } from '@minomarkt/shared/shapes/search';

import { searchSite } from '~/features/search/server';
import type { ArticleSummary } from '~/server/content/articles';

export interface FoundArticles<Article> {
    readonly articles: readonly Article[];
    readonly hasFailed: boolean;
}

export async function findArticles<Article extends Pick<ArticleSummary, 'id'>>(
    word: string,
    articles: readonly Article[],
): Promise<FoundArticles<Article>> {
    if (word === '') {
        return { articles, hasFailed: false };
    }
    const found = await searchSite(word, [ListGroup.Articles]);
    return found === null
        ? { articles, hasFailed: true }
        : {
              articles: found.articleIds.flatMap((id) =>
                  articles.filter((article) => article.id === id),
              ),
              hasFailed: false,
          };
}
