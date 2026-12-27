import 'server-only';

import { cache } from 'react';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import { addressOf } from '~/server/content-address';
import { photoOf, recordFrom } from '~/server/content-parts';
import { textFrom, type TextView } from '~/server/content-view';

import {
    type ArticleSummary,
    countWords,
    ListedArticle,
    readArticles,
} from './articles';
import {
    fieldsOfBlock,
    findAll,
    liveRecord,
    readKept,
    SearchTexts,
    Words,
} from './read';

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

export interface ArticleView extends ArticleSummary {
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly text: TextView | null;
}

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
