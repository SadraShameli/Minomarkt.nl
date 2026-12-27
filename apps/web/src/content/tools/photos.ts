import { existsSync } from 'node:fs';
import path from 'node:path';

import type { Payload } from 'payload';
import * as z from 'zod';

import { DRAWING_KIND, ONLY_PHOTOS } from '~/content/utilities/photo-kinds';
import { PHOTO_SETTINGS } from '~/content/utilities/photo-settings';
import { environment } from '~/environment';

const PROGRESS = 'photo-copies:last';
const QUALITY = '75';
const LONGEST_COPY_MS = 60_000;
const WIDTHS = [...PHOTO_SETTINGS.imageSizes, ...PHOTO_SETTINGS.deviceSizes];

const StoredPhoto = z.object({
    alternativeText: z.string().nullish(),
    filename: z.string(),
    id: z.number(),
    mimeType: z.string().nullish(),
    onlyDecoration: z.boolean().nullish(),
    url: z.string(),
});
type StoredPhoto = z.infer<typeof StoredPhoto>;

interface CopyWork {
    readonly now?: () => number;
    readonly seconds: number | null;
}

async function readPhotos(payload: Payload): Promise<StoredPhoto[]> {
    const { docs } = await payload.find({
        collection: 'media',
        depth: 0,
        pagination: false,
        sort: 'id',
        where: ONLY_PHOTOS,
    });
    return z.array(StoredPhoto).parse(docs);
}

export async function countPhotos(payload: Payload): Promise<string[]> {
    const photos = await readPhotos(payload);
    const withoutFile = photos.filter(
        ({ filename }) =>
            !existsSync(path.join(environment.MEDIA_FOLDER, filename)),
    );
    const withoutText = photos.filter(
        ({ alternativeText, onlyDecoration }) =>
            onlyDecoration !== true && !alternativeText?.trim(),
    );
    const named = (found: readonly StoredPhoto[]) =>
        found.map(({ filename, id }) => `  ${id}  ${filename}`);
    return [
        `Foto's: ${photos.length}`,
        `Zonder bestand: ${withoutFile.length}`,
        ...named(withoutFile),
        `Zonder beschrijving: ${withoutText.length}`,
        ...named(withoutText),
    ];
}

async function askCopy(
    { url }: StoredPhoto,
    width: number,
    format: string,
): Promise<boolean> {
    const address = new URL('/_next/image', environment.SITE_URL);
    address.search = new URLSearchParams({
        q: QUALITY,
        url: new URL(url, environment.SITE_ADDRESS).pathname,
        w: String(width),
    }).toString();
    const answer = await fetch(address, {
        headers: { accept: format },
        signal: AbortSignal.timeout(LONGEST_COPY_MS),
    });
    await answer.arrayBuffer();
    return answer.ok;
}

export async function makeCopies(
    payload: Payload,
    { now = Date.now, seconds }: CopyWork,
): Promise<string[]> {
    const end = seconds === null ? Infinity : now() + seconds * 1000;
    const last = (await payload.kv.get<number>(PROGRESS)) ?? 0;
    const photos = (await readPhotos(payload)).filter(
        ({ mimeType }) => mimeType !== DRAWING_KIND,
    );
    const waiting = photos.filter(({ id }) => id > last);
    const failed: string[] = [];
    let done = 0;
    for (const photo of waiting) {
        if (now() >= end) {
            break;
        }
        for (const width of WIDTHS) {
            for (const format of PHOTO_SETTINGS.formats) {
                if (!(await askCopy(photo, width, format))) {
                    failed.push(`  ${photo.id}  ${width}  ${format}`);
                }
            }
        }
        done += 1;
        await payload.kv.set(PROGRESS, photo.id);
    }
    const left = waiting.length - done;
    if (left === 0) {
        await payload.kv.delete(PROGRESS);
    }
    return [
        `Klaar: ${done} van ${waiting.length} foto's`,
        ...(left === 0
            ? []
            : [`Nog ${left}. Start opnieuw, dan gaat het verder.`]),
        ...(failed.length === 0
            ? []
            : [`Niet gelukt: ${failed.length}`, ...failed]),
    ];
}
