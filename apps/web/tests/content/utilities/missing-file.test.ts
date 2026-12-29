import { getFileHandler } from '@minomarkt/web/node_modules/payload/dist/uploads/endpoints/getFile.js';
import type { PayloadRequest } from 'payload';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import { media } from '~/content/collections/media';

const { folder } = await vi.hoisted(async () => {
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { default: path } = await import('node:path');
    return { folder: mkdtempSync(path.join(tmpdir(), 'minomarkt-files-')) };
});

vi.mock('~/environment', () => ({ environment: { MEDIA_FOLDER: folder } }));

const findOne = vi.fn();

function ask(filename: string, search = ''): Promise<Response> {
    const req = {
        headers: new Headers(),
        payload: {
            collections: { media: { config: media } },
            config: { cors: [] },
            db: { findOne },
            logger: { error: vi.fn() },
        },
        routeParams: { collection: 'media', filename },
        searchParams: new URLSearchParams(search),
        t: (key: string) => key,
        user: null,
    } as unknown as PayloadRequest;
    return getFileHandler(req) as Promise<Response>;
}

beforeAll(async () => {
    const { writeFile } = await import('node:fs/promises');
    const { default: path } = await import('node:path');
    await writeFile(path.join(folder, 'prijslijst.txt'), 'Friet');
});

describe('a file asked by its name', () => {
    it('is given to everyone when it is there', async () => {
        const answer = await ask('prijslijst.txt');
        expect(answer.status).toBe(200);
        await expect(answer.text()).resolves.toBe('Friet');
    });

    it.each(['bestaat-niet.webp', `${'a'.repeat(300)}.webp`])(
        'is not found when the library has no such file: %s',
        async (name) => {
            findOne.mockResolvedValue(null);
            await expect(ask(name)).rejects.toMatchObject({ status: 404 });
        },
    );

    it('stays a fault when the library has it and the disk not', async () => {
        findOne.mockResolvedValue({ filename: 'weg.webp' });
        await expect(ask('weg.webp')).resolves.toMatchObject({ status: 500 });
    });

    it.each(['folder/prijslijst.txt', '../prijslijst.txt'])(
        'is refused outside the library: %s',
        async (name) => {
            await expect(ask(name)).rejects.toMatchObject({ status: 403 });
        },
    );
});
