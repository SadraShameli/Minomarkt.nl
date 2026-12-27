import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import {
    type PhotoUse,
    PhotoUses,
    type ReplacedPhoto,
} from '@minomarkt/shared/shapes/photos';

import { environment } from '~/environment';

const LONGEST_WAIT_MS = 10_000;

async function askMedusa(
    question: string,
    settings: RequestInit = {},
): Promise<unknown> {
    const response = await fetch(
        new URL(`/internal/photos${question}`, environment.MEDUSA_URL),
        {
            ...settings,
            cache: 'no-store',
            headers: {
                'content-type': 'application/json',
                'x-site-key': environment.SITE_KEY,
            },
            redirect: 'error',
            signal: AbortSignal.timeout(LONGEST_WAIT_MS),
        },
    );
    if (!response.ok) {
        throw new Error(`Medusa answered ${response.status} about a photo.`);
    }
    return response.json();
}

export async function readPhotoUses(id: string): Promise<PhotoUse[]> {
    const question = new URLSearchParams({ photo: id });
    return PhotoUses.parse(await askMedusa(`?${question}`)).uses;
}

export async function sendNewPhoto(
    photo: Photo,
    userId: string,
): Promise<void> {
    await askMedusa('', {
        body: JSON.stringify({ photo, userId } satisfies ReplacedPhoto),
        method: 'POST',
    });
}
