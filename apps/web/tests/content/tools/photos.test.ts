import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import type { Payload } from 'payload';
import {
    afterAll,
    afterEach,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { countPhotos, makeCopies } from '~/content/tools/photos';

const { folder } = await vi.hoisted(async () => {
    const files = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { default: path } = await import('node:path');
    return {
        folder: files.mkdtempSync(path.join(tmpdir(), 'minomarkt-copies-')),
    };
});

vi.mock('~/environment', () => ({
    environment: {
        PHOTOS_FOLDER: folder,
        SITE_ADDRESS: 'https://shop.example.test',
        SITE_URL: 'http://site.example.test',
    },
}));

const COPIES_PER_PHOTO = 14;

const kept = new Map<string, unknown>();
const ask = vi.fn();

function photo(id: number, more: object = {}) {
    return {
        alternativeText: 'Pizza',
        filename: `${id}.webp`,
        id,
        mimeType: 'image/webp',
        url: `/api/media/file/${id}.webp`,
        ...more,
    };
}

let photos = [photo(1), photo(2), photo(3)];

const payload = {
    find: () => Promise.resolve({ docs: photos }),
    kv: {
        delete: (key: string) => Promise.resolve(void kept.delete(key)),
        get: (key: string) => Promise.resolve(kept.get(key) ?? null),
        set: (key: string, value: unknown) =>
            Promise.resolve(void kept.set(key, value)),
    },
} as unknown as Payload;

function askedPhotos(): Set<string | null> {
    return new Set(
        ask.mock.calls.map(([address]) =>
            new URL(String(address)).searchParams.get('url'),
        ),
    );
}

beforeEach(() => {
    kept.clear();
    photos = [photo(1), photo(2), photo(3)];
    ask.mockReset().mockImplementation(() =>
        Promise.resolve(new Response('copy')),
    );
    vi.stubGlobal('fetch', ask);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

afterAll(() => {
    rmSync(folder, { force: true, recursive: true });
});

it('counts photos without a file and without a description', async () => {
    writeFileSync(path.join(folder, '1.webp'), 'x');
    writeFileSync(path.join(folder, '3.webp'), 'x');
    photos = [
        photo(1),
        photo(2),
        photo(3, { alternativeText: ' ' }),
        photo(4, { alternativeText: null, onlyDecoration: true }),
    ];
    await expect(countPhotos(payload)).resolves.toEqual([
        "Foto's: 4",
        'Zonder bestand: 2',
        '  2  2.webp',
        '  4  4.webp',
        'Zonder beschrijving: 1',
        '  3  3.webp',
    ]);
});

describe('making copies', () => {
    it('asks every size once in both kinds, but no drawing', async () => {
        photos = [photo(1), photo(2, { mimeType: 'image/svg+xml' })];
        await expect(makeCopies(payload, { seconds: null })).resolves.toEqual([
            "Klaar: 1 van 1 foto's",
        ]);
        expect(ask).toHaveBeenCalledTimes(COPIES_PER_PHOTO);
        expect(askedPhotos()).toEqual(new Set(['/api/media/file/1.webp']));
    });

    it('stops in time and goes on where it was', async () => {
        const moments = [0, 0, 11_000];
        const now = () => moments.shift() ?? 11_000;
        const first = await makeCopies(payload, { now, seconds: 10 });
        expect(first[1]).toContain('Nog 2.');
        ask.mockClear();
        await makeCopies(payload, { seconds: null });
        expect(askedPhotos()).toEqual(
            new Set(['/api/media/file/2.webp', '/api/media/file/3.webp']),
        );
        ask.mockClear();
        await makeCopies(payload, { seconds: null });
        expect(askedPhotos().size).toBe(3);
    });

    it('names what did not work and goes on', async () => {
        ask.mockResolvedValueOnce(new Response(null, { status: 500 }));
        const lines = await makeCopies(payload, { seconds: null });
        expect(lines).toContain('Niet gelukt: 1');
        expect(ask).toHaveBeenCalledTimes(3 * COPIES_PER_PHOTO);
    });
});
