import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { cache } from 'react';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { readsQuery } from '~/content/utilities/query-blocks';
import { mapPaths, type PagePaths } from '~/lib/page-paths';
import { addressOf } from '~/server/content-address';
import {
    photoOf,
    plainText,
    recordFrom,
    type RecordView,
} from '~/server/content-parts';

import {
    BY_HAND,
    findAll,
    Key,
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

export const ListedArticle = z.object({
    address: z.string(),
    date: z.string(),
    id: Key,
    meta: SearchTexts,
    photo: z.unknown().optional(),
    readsQuery: z.boolean(),
    summary: z.string(),
    title: z.string(),
    topic: z.unknown().optional(),
    updatedAt: z.string(),
    wordCount: z.int(),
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
    readonly readsQuery?: boolean;
    readonly summary: string;
    readonly title: string;
    readonly titleLanguages: readonly Locale[];
    readonly topic: RecordView | null;
    readonly updatedAt: string;
    readonly wordCount: number;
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

export function countWords(summary: string, text: unknown) {
    const words = wordsIn(text);
    return { summary: summary || startOf(words), wordCount: words.length };
}

export const readArticles = cache(async (): Promise<ArticleSummary[]> => {
    const [rows, factsOf] = await Promise.all([
        readKept('articles with words and readers', [], async (payload, chosen) => {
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
                    readsQuery: readsQuery(text),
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
