import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { cache } from 'react';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { mapPaths, type PagePaths } from '~/lib/page-paths';
import { addressOf } from '~/server/content-address';
import {
    photoOf,
    plainText,
    recordFrom,
    type RecordView,
    textFrom,
    type TextView,
} from '~/server/content-view';

import {
    BY_HAND,
    fieldsOfBlock,
    findAll,
    Key,
    liveRecord,
    PUBLISHED,
    readKept,
    readRows,
    SearchTexts,
    Words,
} from './read';
import { readNameFacts } from './title-languages';

const WORDS_OF_SUMMARY = 30;
const NEWEST_FIRST = '-date';

const WrittenArticle = z.looseObject({
    summary: Words,
    text: z.unknown().optional(),
});

const ListedArticle = z.object({
    address: z.string(),
    date: z.string(),
    id: Key,
    meta: SearchTexts,
    photo: z.unknown().optional(),
    summary: z.string(),
    title: z.string(),
    topic: z.unknown().optional(),
    updatedAt: z.string(),
    wordCount: z.int(),
});

const ArticleTexts = z.object({
    meta: SearchTexts,
    text: z.unknown().optional(),
});

const ArticleDraft = ListedArticle.omit({ wordCount: true }).extend({
    address: Words,
    summary: Words,
    text: z.unknown().optional(),
    title: Words,
});

const TopicRow = z.object({
    address: z.string(),
    id: Key,
    meta: SearchTexts,
    name: z.string(),
});

export interface ArticleSummary {
    readonly address: string;
    readonly date: string;
    readonly id: Id;
    readonly isOutOfGoogle: boolean;
    readonly paths?: PagePaths;
    readonly photo: PhotoView | null;
    readonly summary: string;
    readonly title: string;
    readonly titleLanguages: readonly Locale[];
    readonly topic: RecordView | null;
    readonly updatedAt: string;
    readonly wordCount: number;
}

export interface ArticleView extends ArticleSummary {
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly text: TextView | null;
}

export interface TopicView {
    readonly address: string;
    readonly id: Id;
    readonly isOutOfGoogle: boolean;
    readonly name: string;
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly titleLanguages: readonly Locale[];
}

function wordsIn(text: unknown): string[] {
    const written = z
        .object({ root: z.looseObject({ type: z.string() }) })
        .nullish()
        .parse(text);
    return written ? plainText(written.root).split(/\s+/).filter(Boolean) : [];
}

function startOf(words: readonly string[]): string {
    const start = words.slice(0, WORDS_OF_SUMMARY).join(' ');
    return words.length > WORDS_OF_SUMMARY ? `${start}…` : start;
}

function countWords(summary: string, text: unknown) {
    const words = wordsIn(text);
    return { summary: summary || startOf(words), wordCount: words.length };
}

export const readArticles = cache(async (): Promise<ArticleSummary[]> => {
    const [rows, factsOf] = await Promise.all([
        readKept('articles with words', [], async (payload, chosen) => {
            const articles = await findAll(payload, chosen, {
                collection: 'articles',
                sort: NEWEST_FIRST,
                where: PUBLISHED,
            });
            return z
                .array(WrittenArticle)
                .parse(articles)
                .map(({ summary, text, ...article }) => ({
                    ...article,
                    ...countWords(summary, text),
                }));
        }),
        readNameFacts('articles'),
    ]);
    return z
        .array(ListedArticle)
        .parse(rows)
        .map(({ meta, ...row }) => {
            const { addresses, languages } = factsOf(row.id);
            const pathOf = (address: string) =>
                addressOf(LinkKind.Article, address);
            return {
                ...row,
                address: pathOf(row.address),
                isOutOfGoogle: meta.isOutOfGoogle,
                paths: mapPaths({ nl: row.address, ...addresses }, pathOf),
                photo: photoOf(row.photo),
                titleLanguages: languages,
                topic: recordFrom('topics', row.topic),
            };
        });
});

export const readArticle = cache(
    async (address: string): Promise<ArticleView | null> => {
        const summary = (await readArticles()).find(
            (article) =>
                article.address === address || article.paths?.nl === address,
        );
        if (summary === undefined) {
            return null;
        }
        const { id } = summary;
        const [article] = await readKept(
            `article ${id}`,
            [],
            (payload, chosen) =>
                findAll(payload, chosen, {
                    collection: 'articles',
                    where: liveRecord(id),
                }),
        );
        if (article === undefined) {
            return null;
        }
        const {
            meta: { searchDescription, searchTitle },
            text,
        } = ArticleTexts.parse(article);
        return {
            ...summary,
            searchDescription,
            searchTitle,
            text: await textFrom(text, fieldsOfBlock),
        };
    },
);

export async function articleOfDraft(found: unknown): Promise<ArticleView> {
    const { address, meta, photo, summary, text, topic, ...article } =
        ArticleDraft.parse(found);
    return {
        ...article,
        ...meta,
        ...countWords(summary, text),
        address: address && addressOf(LinkKind.Article, address),
        photo: photoOf(photo),
        text: await textFrom(text, fieldsOfBlock),
        titleLanguages: [],
        topic: recordFrom('topics', topic),
    };
}

export const readTopics = cache(async (): Promise<TopicView[]> => {
    const [rows, factsOf] = await Promise.all([
        readRows({ collection: 'topics', sort: BY_HAND }, TopicRow),
        readNameFacts('topics'),
    ]);
    return rows.map(({ meta, ...topic }) => ({
        ...topic,
        ...meta,
        titleLanguages: factsOf(topic.id).languages,
    }));
});
