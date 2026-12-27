import { Photo } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import { ButtonLook } from '~/content/fields/button';
import { LinkKind } from '~/content/fields/link';
import type { TextNode } from '~/server/content-view';

export const Words = z
    .string()
    .nullish()
    .transform((words) => words?.trim() ?? '');

export const PhotoValue = Photo.nullable();

export const TextValue = z
    .object({
        root: z.custom<TextNode>(
            (node) =>
                typeof node === 'object' && node !== null && 'type' in node,
        ),
    })
    .nullable();

export const LinkValue = z
    .object({
        address: z.string(),
        id: z.string().nullable(),
        kind: z.enum(LinkKind),
        look: z.enum(ButtonLook).nullable(),
        newTab: z.boolean(),
        text: z.string(),
    })
    .nullable();

export const BlockNode = z.object({
    fields: z.looseObject({ blockType: z.string(), id: z.string() }),
});

export const RecordValue = z.object({ id: z.string() });

export const ShopItemIds = z
    .array(z.string())
    .nullish()
    .transform((ids) => ids ?? []);
