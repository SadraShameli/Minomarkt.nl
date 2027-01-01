import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import FileSystemCache from 'next/dist/server/lib/incremental-cache/file-system-cache';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import ImageCache from '~/server/image-cache';

const KEY = 'invented-key';
const PROGRAM = process.execPath;

type Reading = Parameters<ImageCache['get']>[1];
type Writing = Parameters<ImageCache['set']>;

const readsImage = { isFallback: false, kind: 'IMAGE' } as unknown as Reading;
const readsPage = {
    isFallback: false,
    kind: 'APP_PAGE',
} as unknown as Reading;
const image = {
    buffer: Buffer.from('invented photo'),
    etag: 'etag',
    extension: 'avif',
    kind: 'IMAGE',
    revalidate: 14_400,
    upstreamEtag: 'upstream',
} as unknown as Writing[1];
const context = { kind: 'IMAGE' } as unknown as Writing[2];

let folder = '';

function makeCache(): ImageCache {
    return new ImageCache({
        _requestHeaders: {},
        flushToDisk: false,
        revalidatedTags: [],
    } as unknown as ConstructorParameters<typeof ImageCache>[0]);
}

beforeEach(async () => {
    folder = await mkdtemp(path.join(tmpdir(), 'image-cache-'));
    process.execPath = path.join(folder, 'site');
});

afterEach(async () => {
    process.execPath = PROGRAM;
    vi.restoreAllMocks();
    await rm(folder, { recursive: true });
});

it('keeps a photo beside the program, as long as the setting says', async () => {
    await makeCache().set(KEY, image, context);
    const found = await makeCache().get(KEY, readsImage);
    const { revalidate: _, ...rest } = image as object as {
        readonly revalidate: number;
    };
    expect(found?.value).toEqual(rest);
    expect(found?.lastModified).toBeLessThanOrEqual(Date.now());
    expect(await readdir(path.join(folder, 'cache', 'photos'))).toEqual([KEY]);
});

it('refuses a file it cannot read, so the photo is made again', async () => {
    await makeCache().set(KEY, image, context);
    await writeFile(path.join(folder, 'cache', 'photos', KEY), 'broken');
    await expect(makeCache().get(KEY, readsImage)).rejects.toThrow();
});

it('leaves pages to the memory of Next.js', async () => {
    const get = vi
        .spyOn(FileSystemCache.prototype, 'get')
        .mockResolvedValue(null);
    await makeCache().get('/menu', readsPage);
    expect(get).toHaveBeenCalledExactlyOnceWith('/menu', readsPage);
});
