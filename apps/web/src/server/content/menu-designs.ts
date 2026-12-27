import 'server-only';

import type { Id } from '@minomarkt/shared/shapes/basics';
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
} from './read';

const DesignRow = z.looseObject({
    design: z.enum(DesignKey),
    id: Key,
    name: z.string(),
});

export interface MenuDesignView {
    readonly design: DesignKey;
    readonly id: Id;
    readonly name: string;
    readonly settings: ContentValues;
}

export const readMenuDesigns = cache(async (): Promise<MenuDesignView[]> => {
    const kept = await readKept('menu designs', [], (payload, { locale }) =>
        findAll(
            payload,
            { fallbackLocale: false, locale },
            {
                collection: 'menu-designs',
                sort: BY_HAND,
                where: { and: [PUBLISHED, { on: { equals: true } }] },
            },
        ),
    );
    const rows = z.array(DesignRow).parse(kept);
    return Promise.all(
        rows.map(async ({ design, id, name, ...settings }) => {
            const fields =
                designs.find(({ slug }) => slug === design)?.fields ?? [];
            return {
                design,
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
