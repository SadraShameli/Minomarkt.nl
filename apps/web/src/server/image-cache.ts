import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';

import FileSystemCache from 'next/dist/server/lib/incremental-cache/file-system-cache';
import * as z from 'zod';

type Reading = Parameters<FileSystemCache['get']>;
type Found = Awaited<ReturnType<FileSystemCache['get']>>;
type Value = NonNullable<Found>['value'];
type Image = Extract<Value, { readonly upstreamEtag: string }>;
type Writing = Parameters<FileSystemCache['set']>;

const IMAGE = 'IMAGE';

const StoredImage = z.object({
    buffer: z
        .instanceof(Uint8Array)
        .transform((bytes) =>
            Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength),
        ),
    etag: z.string(),
    extension: z.string(),
    lastModified: z.number(),
    revalidate: z.number().optional(),
    upstreamEtag: z.string(),
});

function isImage(value: unknown): value is Image {
    return (
        typeof value === 'object' &&
        value !== null &&
        'kind' in value &&
        value.kind === IMAGE
    );
}

function placeOf(key: string): string {
    return path.join(path.dirname(process.execPath), 'cache', 'photos', key);
}

async function readImage(key: string): Promise<Found> {
    const stored: unknown = deserialize(await readFile(placeOf(key)));
    const { lastModified, ...image } = StoredImage.parse(stored);
    const value: unknown = { ...image, kind: IMAGE };
    return isImage(value) ? { lastModified, value } : null;
}

async function writeImage(key: string, image: Image): Promise<void> {
    const { buffer, etag, extension, revalidate, upstreamEtag } = image;
    const place = placeOf(key);
    const unfinished = `${place}.${randomUUID()}`;
    await mkdir(path.dirname(place), { recursive: true });
    try {
        await writeFile(
            unfinished,
            serialize({
                buffer,
                etag,
                extension,
                lastModified: Date.now(),
                revalidate,
                upstreamEtag,
            }),
        );
        await rename(unfinished, place);
    } catch (error) {
        await rm(unfinished, { force: true });
        throw error;
    }
}

export default class ImageCache extends FileSystemCache {
    override get(...[key, context]: Reading): Promise<Found> {
        const { kind }: { readonly kind: string } = context;
        return kind === IMAGE
            ? readImage(key)
            : super.get(key, context);
    }

    override set(...[key, value, context]: Writing): Promise<void> {
        return isImage(value)
            ? writeImage(key, value)
            : super.set(key, value, context);
    }
}
