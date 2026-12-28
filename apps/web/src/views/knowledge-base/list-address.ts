import type { Id } from '@minomarkt/shared/shapes/basics';
import type { SearchParams } from 'nuqs/server';

import type { ListChoice } from '~/components/page/list-bar';
import type { Translator } from '~/lib/i18n/translator';
import { Parameter } from '~/lib/parameters';

export const ArticlesParameter = {
    Page: Parameter.Page,
    Search: Parameter.Word,
    Topic: Parameter.Topic,
} as const;

const ARTICLES_PER_PAGE = 5;
const CARDS_IN_ROW = 3;

export interface ArticlesQuestion {
    readonly page: number;
    readonly topic: string;
    readonly word: string;
}

export interface ListedTopic {
    readonly address: string;
    readonly id: Id;
    readonly name: string;
}

interface Listed {
    readonly topic: { readonly id: Id } | null;
}

interface AskedList<Article> {
    readonly address: string;
    readonly allLabel: string;
    readonly articles: readonly Article[];
    readonly asked: ArticlesQuestion;
    readonly found: readonly Article[];
    readonly topics: readonly ListedTopic[];
}

export interface ArticlesList<Article> {
    readonly articles: readonly Article[];
    readonly choices: readonly ListChoice[];
    readonly isFirstLarge: boolean;
    readonly pages: readonly string[];
    readonly question: ArticlesQuestion;
    readonly total: number;
}

function wordIn(params: SearchParams, name: string): string {
    const given = params[name];
    return typeof given === 'string' ? given.trim() : '';
}

export function askedArticles(params: SearchParams): ArticlesQuestion {
    const page = Number(wordIn(params, ArticlesParameter.Page));
    return {
        page: Number.isSafeInteger(page) && page > 0 ? page : 1,
        topic: wordIn(params, ArticlesParameter.Topic),
        word: wordIn(params, ArticlesParameter.Search),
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
    { id }: ListedTopic,
): readonly Article[] {
    return articles.filter(({ topic }) => topic?.id === id);
}

function offeredTopics(
    topics: readonly ListedTopic[],
    articles: readonly Listed[],
): readonly ListedTopic[] {
    return topics
        .map((topic) => ({ count: within(articles, topic).length, topic }))
        .filter(({ count }) => count > 0)
        .toSorted((one, other) => other.count - one.count)
        .map(({ topic }) => topic);
}

export function articlesListOf<Article extends Listed>({
    address,
    allLabel,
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
                label: allLabel,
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

export function emptyAdvice(
    { topic, word }: ArticlesQuestion,
    t: Translator<'articles'>,
): string {
    if (word === '') {
        return t('otherFilter');
    }
    return topic === '' ? t('otherWord') : t('otherWordOrFilter');
}

export function clearLabel(
    { topic, word }: ArticlesQuestion,
    t: Translator<'common'>,
): string {
    return word !== '' && topic === '' ? t('clearWord') : t('clearFilters');
}
