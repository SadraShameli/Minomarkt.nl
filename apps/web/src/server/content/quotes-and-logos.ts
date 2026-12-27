import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { cache } from 'react';
import * as z from 'zod';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import { photoOf } from '~/server/content-parts';
import { linkFrom, type LinkView } from '~/server/content-view';

import { BY_HAND, Key, readLiveRows, Words } from './read';

const QuoteRow = z.object({
    id: Key,
    name: z.string(),
    photo: z.unknown().optional(),
    role: Words,
    text: Words,
});

const LogoRow = z.object({
    id: Key,
    link: z.unknown().optional(),
    name: z.string(),
    picture: z.unknown().optional(),
});

export interface QuoteView {
    readonly id: Id;
    readonly name: string;
    readonly photo: PhotoView | null;
    readonly role: string;
    readonly text: string;
}

export interface LogoView {
    readonly id: Id;
    readonly link: LinkView | null;
    readonly name: string;
    readonly picture: PhotoView | null;
}

export const readQuotes = cache(async (): Promise<QuoteView[]> => {
    const rows = await readLiveRows(
        { collection: 'quotes', sort: BY_HAND },
        QuoteRow,
    );
    return rows.map((row) => ({ ...row, photo: photoOf(row.photo) }));
});

export const readLogos = cache(async (): Promise<LogoView[]> => {
    const rows = await readLiveRows(
        { collection: 'logos', sort: BY_HAND },
        LogoRow,
    );
    return Promise.all(
        rows.map(async (row) => ({
            ...row,
            link: await linkFrom(row.link),
            picture: photoOf(row.picture),
        })),
    );
});
