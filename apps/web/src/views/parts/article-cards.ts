import type { ArticleSummary } from '~/server/content';

import type { ArticleCardFacts } from './article-card';
import { readingTime, shortText } from './article-facts';

export function cardsOf(
    articles: readonly ArticleSummary[],
): ArticleCardFacts[] {
    return articles.map((article) => ({
        ...article,
        readingTime: readingTime(article.wordCount),
        summary: shortText(article.summary),
    }));
}
