import type { Id } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import { PhotoList, type PhotoQuestion } from '@minomarkt/shared/shapes/photos';

import { readEnvironment } from '~/environment';

const LONGEST_ANSWER_MS = 10_000;

export async function askPhotos(
    question: Partial<PhotoQuestion>,
): Promise<PhotoList> {
    const { SITE_KEY, SITE_URL } = readEnvironment();
    const place = new URL('/internal/photos', SITE_URL);
    const asked: [string, number | string | undefined][] =
        Object.entries(question);
    for (const [name, value] of asked) {
        if (value !== undefined && value !== '') {
            place.searchParams.set(name, String(value));
        }
    }
    const answer = await fetch(place, {
        headers: { 'x-site-key': SITE_KEY },
        redirect: 'error',
        signal: AbortSignal.timeout(LONGEST_ANSWER_MS),
    });
    if (!answer.ok) {
        throw new Error(`The site gave no photos: ${answer.status}.`);
    }
    return PhotoList.parse(await answer.json());
}

export async function readPhotoOfNow(id: Id): Promise<Photo | null> {
    const number = Number(id);
    if (!Number.isInteger(number) || number < 1) {
        return null;
    }
    const { photos } = await askPhotos({ photo: number });
    const found = photos.find((photo) => photo.id === id);
    return found === undefined ? null : Photo.parse(found);
}
