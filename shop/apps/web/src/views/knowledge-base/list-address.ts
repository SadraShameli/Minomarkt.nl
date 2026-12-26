import type { Id } from '@minomarkt/shared/shapes/basics';
import * as z from 'zod';

import type { ListChoice } from '~/components/page/list-bar';
import type { ArticleSummary } from '~/server/content';

export const ArticlesParameter = {
    Page: '_paged',
    Search: '_kb_search',
    Topic: '_kb_category',
} as const;

const ARTICLES_PER_PAGE = 5;
const CARDS_IN_ROW = 3;

const PageNumber = z.coerce.number().int().positive().catch(1);
const Word = z.string().trim().catch('');

type AskedParameters = Readonly<
    Record<string, string | string[] | undefined>
>;

export interface ArticlesQuestion {
    readonly page: number;
    readonly topic: string;
    readonly word: string;
}

interface Topic {
    readonly address: string;
    readonly id: Id;
    readonly name: string;
}

type Listed = Pick<ArticleSummary, 'topic'>;

interface AskedList<Article> {
    readonly address: string;
    readonly articles: readonly Article[];
    readonly asked: ArticlesQuestion;
    readonly found: readonly Article[];
    readonly topics: readonly Topic[];
}

export interface ArticlesList<Article> {
    readonly articles: readonly Article[];
    readonly choices: readonly ListChoice[];
    readonly isFirstLarge: boolean;
    readonly pages: readonly string[];
    readonly question: ArticlesQuestion;
    readonly total: number;
}

export function askedArticles(params: AskedParameters): ArticlesQuestion {
    return {
        page: PageNumber.parse(params[ArticlesParameter.Page]),
        topic: Word.parse(params[ArticlesParameter.Topic]),
        word: Word.parse(params[ArticlesParameter.Search]),
    };
}

export function articlesAddress(
    address: string,
    { page = 1, topic = '', word = '' }: Partial<ArticlesQuestion> = {},
): string {
    const parameters = new URLSearchParams([
        ...(word === '' ? [] : [[ArticlesParameter.Search, word]]),
        ...(topic === '' ? [] : [[ArticlesParameter.Topic, topic]]),
        ...(page === 1 ? [] : [[ArticlesParameter.Page, String(page)]]),
    ]).toString();
    return parameters === '' ? address : `${address}?${parameters}`;
}

function within<Article extends Listed>(
    articles: readonly Article[],
    { id }: Topic,
): readonly Article[] {
    return articles.filter(({ topic }) => topic?.id === id);
}

function offeredTopics(
    topics: readonly Topic[],
    articles: readonly Listed[],
): readonly Topic[] {
    return topics
        .map((topic) => ({ count: within(articles, topic).length, topic }))
        .filter(({ count }) => count > 0)
        .toSorted((one, other) => other.count - one.count)
        .map(({ topic }) => topic);
}

export function articlesListOf<Article extends Listed>({
    address,
    articles,
    asked,
    found,
    topics,
}: AskedList<Article>): ArticlesList<Article> {
    const chosen = topics.find((topic) => topic.address === asked.topic);
    const matching = chosen === undefined ? found : within(found, chosen);
    const pages = Math.max(1, Math.ceil(matching.length / ARTICLES_PER_PAGE));
    const question = {
        page: Math.min(asked.page, pages),
        topic: chosen?.address ?? '',
        word: asked.word,
    };
    const { word } = question;
    const start = (question.page - 1) * ARTICLES_PER_PAGE;
    const shown = matching.slice(start, start + ARTICLES_PER_PAGE);
    return {
        articles: shown,
        choices: [
            {
                isActive: chosen === undefined,
                isAvailable: true,
                label: 'Alles',
                url: articlesAddress(address, { word }),
                value: '',
            },
            ...offeredTopics(topics, articles).map((topic) => ({
                isActive: topic.id === chosen?.id,
                isAvailable:
                    topic.id === chosen?.id || within(found, topic).length > 0,
                label: topic.name,
                url: articlesAddress(address, { topic: topic.address, word }),
                value: topic.address,
            })),
        ],
        isFirstLarge: shown.length % CARDS_IN_ROW !== 0,
        pages: Array.from({ length: pages }, (_, place) =>
            articlesAddress(address, { ...question, page: place + 1 }),
        ),
        question,
        total: matching.length,
    };
}

export function emptyAdvice({ topic, word }: ArticlesQuestion): string {
    if (word === '') {
        return 'Kies een ander filter.';
    }
    return topic === ''
        ? 'Probeer een ander woord.'
        : 'Probeer een ander woord of wis de filters.';
}

export function clearLabel({ topic, word }: ArticlesQuestion): string {
    return word !== '' && topic === '' ? 'Wis zoekwoord' : 'Wis filters';
}
