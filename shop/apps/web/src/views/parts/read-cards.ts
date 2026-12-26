import 'server-only';

import { type ArticleSummary, readArticle } from '~/server/content';

import type { ArticleCardFacts } from './article-card';
import { readingTime, shortText } from './article-facts';

export async function readCards(
    articles: readonly ArticleSummary[],
): Promise<ArticleCardFacts[]> {
    return Promise.all(
        articles.map(async (article) => {
            const whole = await readArticle(article.address);
            return {
                ...article,
                readingTime: readingTime(whole?.text ?? null),
                summary: shortText(article.summary),
            };
        }),
    );
}
