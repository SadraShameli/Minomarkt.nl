import * as z from 'zod';

import { PhotoPlace } from '../values/photos.ts';
import { Id } from './basics.ts';
import { Photo } from './catalogue.ts';

const Key = z.coerce.number().int().positive();

export const PhotoQuestion = z.object({
    folder: Key.optional(),
    page: Key.default(1),
    photo: Key.optional(),
    word: z.string().trim().max(100).optional(),
});
export type PhotoQuestion = z.infer<typeof PhotoQuestion>;

export const PhotoFolder = z.object({
    id: Id,
    name: z.string(),
    parentId: Id.nullable(),
});
export type PhotoFolder = z.infer<typeof PhotoFolder>;

export const NamedPhoto = Photo.extend({ name: z.string() });
export type NamedPhoto = z.infer<typeof NamedPhoto>;

export const PhotoList = z.object({
    folders: z.array(PhotoFolder),
    pages: z.int().nonnegative(),
    photos: z.array(NamedPhoto),
});
export type PhotoList = z.infer<typeof PhotoList>;

export const PhotoUse = z.object({
    name: z.string(),
    place: z.enum(PhotoPlace),
});
export type PhotoUse = z.infer<typeof PhotoUse>;

export const PhotoUses = z.object({ uses: z.array(PhotoUse) });
export type PhotoUses = z.infer<typeof PhotoUses>;

export const ReplacedPhoto = z.object({ photo: Photo, userId: Id });
export type ReplacedPhoto = z.infer<typeof ReplacedPhoto>;
