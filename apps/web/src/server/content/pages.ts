import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { Locale } from '@minomarkt/shared/values/locale';
import { getLocale, getTranslations } from 'next-intl/server';
import type { SelectType } from 'payload';
import { cache } from 'react';
import * as z from 'zod';

import { LinkKind } from '~/content/fields/link';
import type { PhotoView } from '~/content/utilities/photo-from-media';
import { withBoardTitle } from '~/features/menu-designs/board/board-title';
import { mapPaths, type PagePaths } from '~/lib/page-paths';
import { pageCacheName } from '~/server/cache-names';
import { addressOf } from '~/server/content-address';
import {
    type ContentBlock,
    photoOf,
    textFrom,
    type TextView,
    viewOfBlocks,
} from '~/server/content-view';

import {
    BY_HAND,
    fieldsOfBlock,
    findAll,
    Key,
    liveRecord,
    openPayload,
    PUBLISHED,
    readKept,
    Rows,
    SearchTexts,
    Words,
    wordsOfVisitor,
} from './read';
import { readNameFacts } from './title-languages';

const PAGE_PARTS = {
    blocks: true,
    createdAt: true,
    meta: true,
    photo: true,
    text: true,
} as const;

const PageWithPassword = z.looseObject({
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
    title: z.string(),
    updatedAt: z.string(),
});

const MENU_BOARD = 'menu-board';

const PageDocument = z.object({
    blocks: Rows,
    createdAt: z.string().optional(),
    meta: SearchTexts,
    photo: z.unknown().optional(),
    text: z.unknown().optional(),
});

const DraftRow = z.object({
    address: Words,
    id: Key,
    meta: SearchTexts,
    title: Words,
    updatedAt: z.string(),
});

export interface PageSummary {
    readonly address: string;
    readonly id: Id;
    readonly isOutOfGoogle: boolean;
    readonly needsPassword: boolean;
    readonly paths?: PagePaths;
    readonly title: string;
    readonly titleLanguages: readonly Locale[];
    readonly updatedAt: string;
}

export interface ClosedPage extends PageSummary {
    readonly needsPassword: true;
}

export interface OpenPage extends PageSummary {
    readonly blocks: readonly ContentBlock[];
    readonly madeAt?: string;
    readonly needsPassword: false;
    readonly photo: PhotoView | null;
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly text: TextView | null;
}

export type PageView = ClosedPage | OpenPage;

export const readPages = cache(async (): Promise<PageSummary[]> => {
    const [rows, factsOf] = await Promise.all([
        readKept('pages', [], async (payload, words) => {
            const pages = await findAll(payload, words, {
                collection: 'pages',
                select: {
                    address: true,
                    meta: { outOfGoogle: true },
                    password: true,
                    title: true,
                    updatedAt: true,
                },
                sort: BY_HAND,
                where: PUBLISHED,
            });
            return z
                .array(PageWithPassword)
                .parse(pages)
                .map(({ password, ...page }) => ({
                    ...page,
                    needsPassword: password !== null,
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

async function openPageOf(
    summary: PageSummary,
    page: unknown,
): Promise<OpenPage> {
    const {
        blocks,
        createdAt: madeAt,
        meta: { searchDescription, searchTitle },
        photo,
        text,
    } = PageDocument.parse(page);
    return {
        ...summary,
        blocks: await viewOfBlocks(blocks, fieldsOfBlock),
        madeAt,
        needsPassword: false,
        photo: photoOf(photo),
        searchDescription,
        searchTitle,
        text: await textFrom(text, fieldsOfBlock),
    };
}

export function pageOfDraft(found: unknown): Promise<OpenPage> {
    const { address, id, meta, title, updatedAt } = DraftRow.parse(found);
    return openPageOf(
        {
            address: address && addressOf(LinkKind.Page, address),
            id,
            isOutOfGoogle: meta.isOutOfGoogle,
            needsPassword: false,
            title,
            titleLanguages: [],
            updatedAt,
        },
        found,
    );
}

async function withUsualTitle(page: OpenPage): Promise<OpenPage> {
    if (!page.blocks.some(({ blockType }) => blockType === MENU_BOARD)) {
        return page;
    }
    const [locale, t] = await Promise.all([
        getLocale(),
        getTranslations('menuBoard'),
    ]);
    return withBoardTitle(page, locale, t('title'));
}

const readPublicPage = cache(
    async (summary: PageSummary): Promise<OpenPage | null> => {
        const { id } = summary;
        const tags = [pageCacheName(id)];
        const [page] = await readKept(`page ${id}`, tags, (payload, words) =>
            findAll(payload, words, {
                collection: 'pages',
                select: PAGE_PARTS,
                where: {
                    and: [
                        liveRecord(id),
                        {
                            or: [
                                { password: { exists: false } },
                                { password: { equals: '' } },
                            ],
                        },
                    ],
                },
            }),
        );
        return page === undefined
            ? null
            : withUsualTitle(await openPageOf(summary, page));
    },
);

async function findLivePage(id: Id, select: SelectType) {
    const [page] = await findAll(await openPayload(), await wordsOfVisitor(), {
        collection: 'pages',
        select,
        where: liveRecord(id),
    });
    return page;
}

export async function readPagePassword(id: Id): Promise<string | null> {
    const page = await findLivePage(id, { password: true });
    return page === undefined ? null : PageWithPassword.parse(page).password;
}

export async function readClosedPage(
    summary: ClosedPage,
): Promise<OpenPage | null> {
    const page = await findLivePage(summary.id, PAGE_PARTS);
    return page === undefined ? null : openPageOf(summary, page);
}

async function readOnePage(
    isWanted: (page: PageSummary) => boolean,
): Promise<PageView | null> {
    const page = (await readPages()).find(isWanted);
    if (page === undefined) {
        return null;
    }
    return page.needsPassword
        ? { ...page, needsPassword: true }
        : readPublicPage(page);
}

export const readPage = cache((address: string) =>
    readOnePage(
        (page) => page.address === address || page.paths?.nl === address,
    ),
);

export const readPageById = cache((id: Id) =>
    readOnePage((page) => page.id === id),
);
