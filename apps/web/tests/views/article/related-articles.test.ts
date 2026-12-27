import { describe, expect, it } from 'vitest';

import { relatedArticles } from '~/views/article/related-articles';

function article(id: string, topicId: string | null = null) {
    return {
        id,
        topic:
            topicId === null
                ? null
                : { address: topicId, id: topicId, name: topicId },
    };
}

function idsNear(id: string, articles: ReturnType<typeof article>[]) {
    const shown = articles.find((one) => one.id === id) ?? article(id);
    return relatedArticles(shown, articles).map((one) => one.id);
}

describe('more articles below an article', () => {
    it('are the next ones, and start again after the last', () => {
        const articles = ['1', '2', '3', '4', '5'].map((id) => article(id));
        expect(idsNear('1', articles)).toEqual(['2', '3', '4']);
        expect(idsNear('4', articles)).toEqual(['5', '1', '2']);
        expect(idsNear('5', articles)).toEqual(['1', '2', '3']);
    });

    it('have the same topic first', () => {
        const articles = [
            article('1', 'halal'),
            article('2', 'pizza'),
            article('3'),
            article('4', 'halal'),
            article('5', 'halal'),
        ];
        expect(idsNear('4', articles)).toEqual(['5', '1', '2']);
        expect(idsNear('3', articles)).toEqual(['4', '5', '1']);
    });

    it('are less than three when there are no more', () => {
        expect(idsNear('1', [article('1'), article('2')])).toEqual(['2']);
        expect(idsNear('1', [article('1')])).toEqual([]);
    });

    it('are the newest for an article that is not in the list', () => {
        const articles = ['1', '2', '3', '4'].map((id) => article(id));
        expect(idsNear('9', articles)).toEqual(['1', '2', '3']);
    });
});
