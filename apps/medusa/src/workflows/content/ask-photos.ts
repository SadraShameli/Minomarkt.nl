import type { Id } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { PhotoList, type PhotoQuestion } from '@minomarkt/shared/shapes/photos';

import { askSite } from '~/lib/ask-site';

export async function askPhotos(
    question: Partial<PhotoQuestion>,
): Promise<PhotoList> {
    const wanted = new URLSearchParams();
    const asked: [string, number | string | undefined][] =
        Object.entries(question);
    for (const [name, value] of asked) {
        if (value !== undefined && value !== '') {
            wanted.set(name, String(value));
        }
    }
    const answer = await askSite(`/internal/photos?${wanted}`);
    return PhotoList.parse(await answer.json());
}

export async function readPhotoOfNow(id: Id): Promise<Photo | null> {
    const number = Number(id);
    if (!Number.isSafeInteger(number) || number < 1) {
        return null;
    }
    const { photos } = await askPhotos({ photo: number });
    const found = photos.find((photo) => photo.id === id);
    return found === undefined ? null : Photo.parse(found);
}
