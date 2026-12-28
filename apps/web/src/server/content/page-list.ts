import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { cache } from 'react';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import { readsQuery } from '~/content/utilities/query-blocks';
import { mapPaths, type PagePaths } from '~/lib/page-paths';
import { addressOf } from '~/server/content-address';

import {
    BY_HAND,
    findAll,
    Key,
    PUBLISHED,
    readKept,
    SearchTexts,
} from './read';
import { readNameFacts } from './title-languages';

export const PageWithPassword = z.looseObject({
    password: z
        .string()
        .nullish()
        .transform((password) => (password ?? '') || null),
});

const PageRow = z.object({
    address: z.string(),
    id: Key,
    meta: SearchTexts,
    needsPassword: z.boolean(),
    readsQuery: z.boolean(),
    title: z.string(),
    updatedAt: z.string(),
});

export interface PageSummary {
    readonly address: string;
    readonly id: Id;
    readonly isOutOfGoogle: boolean;
    readonly needsPassword: boolean;
    readonly paths?: PagePaths;
    readonly readsQuery?: boolean;
    readonly title: string;
    readonly titleLanguages: readonly Locale[];
    readonly updatedAt: string;
}

export const readPages = cache(async (): Promise<PageSummary[]> => {
    const [rows, factsOf] = await Promise.all([
        readKept('pages with readers', [], async (payload, words) => {
            const pages = await findAll(payload, words, {
                collection: 'pages',
                select: {
                    address: true,
                    blocks: true,
                    meta: { outOfGoogle: true },
                    password: true,
                    text: true,
                    title: true,
                    updatedAt: true,
                },
                sort: BY_HAND,
                where: PUBLISHED,
            });
            return z
                .array(PageWithPassword)
                .parse(pages)
                .map(({ blocks, password, text, ...page }) => ({
                    ...page,
                    needsPassword: password !== null,
                    readsQuery: readsQuery(blocks, text),
                }));
        }),
        readNameFacts('pages'),
    ]);
    return z
        .array(PageRow)
        .parse(rows)
        .map(({ meta, ...row }) => {
            const { addresses, languages } = factsOf(row.id);
            const pathOf = (address: string) =>
                addressOf(LinkKind.Page, address);
            return {
                ...row,
                address: pathOf(row.address),
                isOutOfGoogle: meta.isOutOfGoogle,
                paths: mapPaths({ nl: row.address, ...addresses }, pathOf),
                titleLanguages: languages,
            };
        });
});
