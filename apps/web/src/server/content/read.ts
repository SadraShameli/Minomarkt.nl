import 'server-only';

import { forNobody } from '@minomarkt/observability/caller';
import type { Id } from '@minomarkt/shared/shapes/basics';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { getLocale } from 'next-intl/server';
import {
    type CollectionSlug,
    flattenAllFields,
    getPayload,
    type GlobalSlug,
    type Payload,
    type SelectType,
    type Where,
} from 'payload';
import { cache } from 'react';
import * as z from 'zod';

import { blocks } from '~/content/lists/blocks';
import config from '~/payload.config';
import { CacheName } from '~/server/cache-names';
import { RECORD_FIELDS } from '~/server/content-parts';
import type { FieldsOfBlock } from '~/server/content-view';
import { showsDrafts } from '~/server/drafts';
import { leavePageOutOfMemory } from '~/server/incomplete-page';
import { keep } from '~/server/keep';

const RENEWED_AFTER_SECONDS = 60;

export const PUBLISHED: Where = { _status: { equals: 'published' } };
export const BY_HAND = '_order';

export const Words = z
    .string()
    .nullish()
    .transform((text) => text ?? '');
export const Tick = z
    .boolean()
    .nullish()
    .transform((on) => on === true);
export const Rows = z
    .array(z.unknown())
    .nullish()
    .transform((rows) => rows ?? []);
export const Key = z.number().transform(String);

export const SearchTexts = z
    .object({ description: Words, outOfGoogle: Tick, title: Words })
    .nullish()
    .transform((texts) => ({
        isOutOfGoogle: texts?.outOfGoogle ?? false,
        searchDescription: texts?.description ?? '',
        searchTitle: texts?.title ?? '',
    }));

interface ListQuestion {
    readonly collection: CollectionSlug;
    readonly draft?: boolean;
    readonly select?: SelectType;
    readonly sort?: string;
    readonly where?: Where;
}

export interface WordsIn {
    readonly fallbackLocale: Locale | false;
    readonly locale: Locale;
}

export async function wordsOfVisitor(): Promise<WordsIn> {
    return { fallbackLocale: DEFAULT_LOCALE, locale: await getLocale() };
}

export function openPayload(): Promise<Payload> {
    return forNobody(() => getPayload({ config, cron: true }));
}

export function liveRecord(id: Id): Where {
    return { and: [PUBLISHED, { id: { equals: id } }] };
}

export async function readKept<Kept extends object | null>(
    name: string,
    tags: string[],
    read: (payload: Payload, words: WordsIn) => Promise<Kept>,
): Promise<Kept> {
    const words = await wordsOfVisitor();
    try {
        return await keep(
            {
                name: ['content', words.locale, name],
                seconds: RENEWED_AFTER_SECONDS,
                tags: [CacheName.Content, ...tags],
            },
            async () => read(await openPayload(), words),
        );
    } catch (error) {
        await leavePageOutOfMemory();
        throw error;
    }
}

export async function findAll(
    payload: Payload,
    words: WordsIn,
    question: ListQuestion,
) {
    const { docs } = await payload.find({
        draft: false,
        ...question,
        ...words,
        depth: 1,
        pagination: false,
        populate: RECORD_FIELDS,
    });
    return docs;
}

export async function readRows<Row extends z.ZodType>(
    question: ListQuestion,
    shape: Row,
    tags: string[] = [],
): Promise<z.output<Row>[]> {
    const rows = await readKept(
        `all ${question.collection}`,
        tags,
        (payload, words) => findAll(payload, words, question),
    );
    return z.array(shape).parse(rows);
}

export async function readLiveRows<Row extends z.ZodType>(
    question: Pick<ListQuestion, 'collection' | 'sort'>,
    shape: Row,
    tags: string[] = [],
): Promise<z.output<Row>[]> {
    if (!showsDrafts(question.collection)) {
        return readRows({ ...question, where: PUBLISHED }, shape, tags);
    }
    return z.array(shape).parse(
        await findAll(await openPayload(), await wordsOfVisitor(), {
            ...question,
            draft: true,
        }),
    );
}

export const readGlobalDocument = cache((slug: GlobalSlug) =>
    readKept(`global ${slug}`, [CacheName.Site], (payload, words) =>
        payload.findGlobal({
            ...words,
            depth: 1,
            draft: false,
            populate: RECORD_FIELDS,
            slug,
        }),
    ),
);

export const fieldsOfBlock: FieldsOfBlock = (slug) => {
    const block = blocks.find((one) => one.slug === slug);
    return block && flattenAllFields({ cache: true, fields: block.fields });
};
