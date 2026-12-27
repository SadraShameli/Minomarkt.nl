import 'server-only';

import type { GlobalSlug } from 'payload';
import { cache } from 'react';
import * as z from 'zod';

import type { PhotoView } from '~/content/utilities/photo-from-media';
import config from '~/payload.config';
import { photoOf } from '~/server/content-parts';
import { viewOf } from '~/server/content-view';

import { fieldsOfBlock, readGlobalDocument } from './read';

const SiteDocument = z.object({
    icon: z.unknown().optional(),
    socialPhoto: z.unknown().optional(),
});

export interface SiteView {
    readonly icon: PhotoView | null;
    readonly socialPhoto: PhotoView | null;
}

export const readSite = cache(async (): Promise<SiteView> => {
    const { icon, socialPhoto } = SiteDocument.parse(
        await readGlobalDocument('site'),
    );
    return { icon: photoOf(icon), socialPhoto: photoOf(socialPhoto) };
});

export async function readGlobal<Shape extends z.ZodType>(
    slug: GlobalSlug,
    shape: Shape,
): Promise<z.output<Shape>> {
    const { globals } = await config;
    const global = globals.find((one) => one.slug === slug);
    if (global === undefined) {
        throw new Error(`There is no global ${slug}.`);
    }
    return shape.parse(
        await viewOf(
            global.flattenedFields,
            await readGlobalDocument(slug),
            fieldsOfBlock,
        ),
    );
}
