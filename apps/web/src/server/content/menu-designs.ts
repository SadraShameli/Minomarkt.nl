import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { flattenAllFields } from 'payload';
import { cache } from 'react';
import * as z from 'zod';

import { designs } from '~/content/lists/designs';
import { DesignKey } from '~/features/menu-designs/designs/design';
import { type ContentValues, viewOf } from '~/server/content-view';

import {
    BY_HAND,
    fieldsOfBlock,
    findAll,
    Key,
    PUBLISHED,
    readKept,
    Words,
} from './read';

const DesignRow = z.looseObject({
    design: z.enum(DesignKey),
    id: Key,
    name: Words,
});

const DesignRows = z.object({
    dutch: z.array(DesignRow),
    rows: z.array(DesignRow),
});

export interface MenuDesignView {
    readonly design: DesignKey;
    readonly dutchName: string;
    readonly id: Id;
    readonly name: string;
    readonly settings: ContentValues;
}

export const readMenuDesigns = cache(async (): Promise<MenuDesignView[]> => {
    const kept = await readKept(
        'menu designs',
        [],
        async (payload, { locale }) => {
            const rowsIn = (language: Locale) =>
                findAll(
                    payload,
                    { fallbackLocale: false, locale: language },
                    {
                        collection: 'menu-designs',
                        sort: BY_HAND,
                        where: { and: [PUBLISHED, { on: { equals: true } }] },
                    },
                );
            const rows = await rowsIn(locale);
            return {
                dutch:
                    locale === DEFAULT_LOCALE
                        ? rows
                        : await rowsIn(DEFAULT_LOCALE),
                rows,
            };
        },
    );
    const { dutch, rows } = DesignRows.parse(kept);
    const dutchNames = new Map(dutch.map(({ id, name }) => [id, name]));
    return Promise.all(
        rows.map(async ({ design, id, name, ...settings }) => {
            const fields =
                designs.find(({ slug }) => slug === design)?.fields ?? [];
            return {
                design,
                dutchName: dutchNames.get(id) ?? '',
                id,
                name,
                settings: await viewOf(
                    flattenAllFields({ cache: true, fields }),
                    settings[design] ?? {},
                    fieldsOfBlock,
                ),
            };
        }),
    );
});
