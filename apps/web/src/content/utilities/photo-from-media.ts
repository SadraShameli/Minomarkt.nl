import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import { isShownKind } from './photo-kinds';

export interface PhotoView extends Photo {
    readonly focus?: { readonly x: number; readonly y: number };
    readonly height?: number;
    readonly width?: number;
}

const Kind = z.object({ mimeType: z.string().nullish() });

const MediaRecord = z.object({
    alternativeText: z.string().nullish(),
    focalX: z.number().nullish(),
    focalY: z.number().nullish(),
    height: z.number().positive(),
    id: z.number(),
    onlyDecoration: z.boolean().nullish(),
    url: z.string().startsWith('/'),
    width: z.number().positive(),
});

export function photoFromMedia(record: unknown): PhotoView | null {
    if (record === null || record === undefined) {
        return null;
    }
    const { mimeType } = Kind.parse(record);
    if (mimeType && !isShownKind(mimeType)) {
        return null;
    }
    const media = MediaRecord.parse(record);
    return {
        address: media.url,
        alternativeText: media.onlyDecoration
            ? ''
            : (media.alternativeText ?? ''),
        focus: { x: media.focalX ?? 50, y: media.focalY ?? 50 },
        height: media.height,
        id: String(media.id),
        width: media.width,
    };
}
