import type { ArticleSummary } from '~/server/content/articles';

const MOST_RELATED = 3;

export function relatedArticles<
    Listed extends Pick<ArticleSummary, 'id' | 'topic'>,
>(
    { id, topic }: Pick<ArticleSummary, 'id' | 'topic'>,
    articles: readonly Listed[],
): readonly Listed[] {
    const place = articles.findIndex((one) => one.id === id);
    const others = [
        ...articles.slice(place + 1),
        ...articles.slice(0, Math.max(0, place)),
    ];
    const isKindred = (one: Listed): boolean =>
        topic !== null && one.topic?.id === topic.id;
    return [
        ...others.filter(isKindred),
        ...others.filter((one) => !isKindred(one)),
    ].slice(0, MOST_RELATED);
}
