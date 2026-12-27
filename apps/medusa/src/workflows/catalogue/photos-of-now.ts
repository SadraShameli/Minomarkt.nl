import type { Photo } from '@minomarkt/shared/shapes/catalogue';

import { textOrNull } from '~/lib/text-or-null';

import { readPhotoOfNow } from '../content/ask-photos.ts';
import { GoneKind, type GonePart } from './gone-parts.ts';
import type { DishVersion, PackageVersion } from './write-version.ts';

type StoredPhoto = DishVersion['photos'][number];

type SquarePhoto = NonNullable<PackageVersion['details']>['square_photo'];

interface PhotosOfNow {
    readonly gone: GonePart[];
    readonly photos: StoredPhoto[];
}

function toStored({ id, ...photo }: Photo): StoredPhoto {
    return { ...photo, photo_id: id };
}

function goneOf(photoId: string, name: string | null): GonePart {
    return { id: photoId, kind: GoneKind.Photo, name };
}

async function findPhoto(
    photo: StoredPhoto,
    shown: readonly StoredPhoto[],
): Promise<StoredPhoto | null> {
    if (photo.photo_id === null) {
        return photo;
    }
    const known = shown.find(({ photo_id }) => photo_id === photo.photo_id);
    if (known) {
        return known;
    }
    const found = await readPhotoOfNow(photo.photo_id);
    return found ? toStored(found) : null;
}

export async function photosOfNow(
    earlier: readonly StoredPhoto[],
    shown: readonly StoredPhoto[],
): Promise<PhotosOfNow> {
    const found = await Promise.all(
        earlier.map(async (photo) => ({
            now: await findPhoto(photo, shown),
            photo,
        })),
    );
    return {
        gone: found.flatMap(({ now, photo }) =>
            now === null && photo.photo_id !== null
                ? [goneOf(photo.photo_id, textOrNull(photo.alternativeText))]
                : [],
        ),
        photos: found.flatMap(({ now }) => now ?? []),
    };
}

export async function squarePhotoOfNow(
    earlier: SquarePhoto,
    shown: SquarePhoto,
): Promise<{ gone: GonePart[]; photo: SquarePhoto }> {
    if (earlier === null || earlier.photo_id === shown?.photo_id) {
        return { gone: [], photo: earlier && shown };
    }
    const found = await readPhotoOfNow(earlier.photo_id);
    return found
        ? { gone: [], photo: { address: found.address, photo_id: found.id } }
        : { gone: [goneOf(earlier.photo_id, null)], photo: null };
}
