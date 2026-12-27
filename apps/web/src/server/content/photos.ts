import 'server-only';

import type { PhotoList, PhotoQuestion } from '@minomarkt/shared/shapes/photos';
import type { Where } from 'payload';
import * as z from 'zod';

import { ONLY_PHOTOS } from '~/content/utilities/photo-kinds';
import { photoOf } from '~/server/content-parts';

import { Key, openPayload } from './read';

const FOLDERS = 'payload-folders';
const PHOTOS_PER_PAGE = 40;

const FolderRow = z.object({
    folder: Key.nullish(),
    id: Key,
    name: z.string(),
});

const NamedFile = z.object({ filename: z.string() });

function wherePhotos({ folder, photo, word }: PhotoQuestion): Where {
    return {
        and: [
            ONLY_PHOTOS,
            ...(photo === undefined ? [] : [{ id: { equals: photo } }]),
            ...(folder === undefined ? [] : [{ folder: { equals: folder } }]),
            ...(word
                ? [
                      {
                          or: [
                              { filename: { like: word } },
                              { alternativeText: { like: word } },
                          ],
                      },
                  ]
                : []),
        ],
    };
}

export async function readPhotoList(
    question: PhotoQuestion,
): Promise<PhotoList> {
    const payload = await openPayload();
    const [media, folders] = await Promise.all([
        payload.find({
            collection: 'media',
            depth: 0,
            limit: PHOTOS_PER_PAGE,
            page: question.page,
            sort: 'filename',
            where: wherePhotos(question),
        }),
        payload.find({
            collection: FOLDERS,
            depth: 0,
            pagination: false,
        }),
    ]);
    return {
        folders: z
            .array(FolderRow)
            .parse(folders.docs)
            .map(({ folder, id, name }) => ({
                id,
                name,
                parentId: folder ?? null,
            }))
            .toSorted((one, other) => one.name.localeCompare(other.name, 'nl')),
        pages: media.totalPages,
        photos: media.docs.flatMap((record) => {
            const photo = photoOf(record);
            const { filename } = NamedFile.parse(record);
            return photo ? [{ ...photo, name: filename }] : [];
        }),
    };
}
