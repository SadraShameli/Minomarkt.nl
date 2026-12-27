import { dayOf } from '@minomarkt/shared/dates';
import type { Moment } from '@minomarkt/shared/shapes/basics';

import type { ArticleSummary } from '~/server/content/articles';

import type { ArticleCardFacts } from './article-card';

const WORDS_PER_MINUTE = 200;
const WORDS_ON_CARD = 24;
const CUT_OFF = '…';

function wordsOf(text: string): string[] {
    return text.split(/\s+/).filter(Boolean);
}

export function readingTime(wordCount: number): string {
    const minutes = Math.max(1, Math.ceil(wordCount / WORDS_PER_MINUTE));
    return `${minutes} min lezen`;
}

export function shortText(summary: string): string {
    return summary.endsWith(CUT_OFF)
        ? `${wordsOf(summary.slice(0, -CUT_OFF.length)).slice(0, WORDS_ON_CARD).join(' ')}${CUT_OFF}`
        : summary;
}

export function changedOn({
    date,
    updatedAt,
}: Pick<ArticleSummary, 'date' | 'updatedAt'>): Moment | null {
    return dayOf(new Date(date)) === dayOf(new Date(updatedAt))
        ? null
        : updatedAt;
}

export function cardsOf(
    articles: readonly ArticleSummary[],
): ArticleCardFacts[] {
    return articles.map((article) => ({
        ...article,
        readingTime: readingTime(article.wordCount),
        summary: shortText(article.summary),
    }));
}
