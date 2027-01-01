import { generateFileData } from '@minomarkt/web/node_modules/payload/dist/uploads/generateFileData.js';
import type { PayloadRequest } from 'payload';
import sharp from 'sharp';
import { afterAll, assert, describe, expect, it, vi } from 'vitest';

import { media } from '~/content/collections/media';
import { refuseInDutch } from '~/content/hooks/refuse-file';

const { folder } = await vi.hoisted(async () => {
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { default: path } = await import('node:path');
    return { folder: mkdtempSync(path.join(tmpdir(), 'minomarkt-photos-')) };
});

vi.mock('~/environment', () => ({ environment: { MEDIA_FOLDER: folder } }));

type BeforeOperation = NonNullable<
    NonNullable<typeof media.hooks>['beforeOperation']
>[number];

const BROWN = { b: 51, g: 102, r: 170 };

afterAll(async () => {
    const { rm } = await import('node:fs/promises');
    await rm(folder, { force: true, recursive: true });
});

async function upload(name: string, mimetype: string, data: Buffer) {
    const req = {
        file: { data, mimetype, name, size: data.length },
        payload: {
            config: { sharp },
            db: { findOne: () => Promise.resolve(null) },
            logger: { error: vi.fn(), info: vi.fn(), warn: vi.fn() },
        },
        query: {},
        t: (key: string) => key,
    } as unknown as PayloadRequest;
    const args = { data: {}, req };
    for (const hook of media.hooks?.beforeOperation ?? []) {
        await hook({
            args,
            operation: 'create',
            req,
        } as unknown as Parameters<BeforeOperation>[0]);
    }
    const { data: stored, files } = await generateFileData({
        collection: { config: media },
        data: {},
        operation: 'create',
        req,
        throwOnMissingFile: true,
    } as unknown as Parameters<typeof generateFileData>[0]);
    const [saved] = files;
    if (saved === undefined || !('buffer' in saved)) {
        throw new Error(`Nothing is saved of ${name}`);
    }
    return { file: saved.buffer, stored };
}

function photo(width = 200, height = 100) {
    return sharp({
        create: { background: BROWN, channels: 3, height, width },
    });
}

describe('uploading a photo', () => {
    it('takes out place and camera, and stands it upright', async () => {
        const fromPhone = await photo()
            .withExif({
                IFD0: { Make: 'Camera' },
                IFD3: { GPSLatitude: '52/1 0/1 0/1', GPSLatitudeRef: 'N' },
            })
            .withMetadata({ orientation: 6 })
            .jpeg()
            .toBuffer();
        expect((await sharp(fromPhone).metadata()).exif).toBeDefined();
        const { file, stored } = await upload(
            'phone.jpg',
            'image/jpeg',
            fromPhone,
        );
        const after = await sharp(file).metadata();
        expect(after.exif).toBeUndefined();
        expect(after.orientation).toBeUndefined();
        expect([after.width, after.height]).toEqual([100, 200]);
        expect(stored).toMatchObject({
            filename: expect.stringMatching(/^phone-\d{13}\.webp$/) as unknown,
            height: 200,
            mimeType: 'image/webp',
            width: 100,
        });
    });

    it('keeps the see-through part of a PNG', async () => {
        const png = await sharp({
            create: {
                background: { ...BROWN, alpha: 0 },
                channels: 4,
                height: 10,
                width: 10,
            },
        })
            .png()
            .toBuffer();
        const { file } = await upload('logo.png', 'image/png', png);
        const { data } = await sharp(file)
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
        expect(data[3]).toBe(0);
    });

    it('keeps a GIF moving', async () => {
        const pictures = await Promise.all(
            ['#111111', '#eeeeee'].map((background) =>
                sharp({
                    create: { background, channels: 3, height: 20, width: 30 },
                })
                    .png()
                    .toBuffer(),
            ),
        );
        const gif = await sharp(pictures, { join: { animated: true } })
            .gif()
            .toBuffer();
        const { file, stored } = await upload('moving.gif', 'image/gif', gif);
        expect((await sharp(file).metadata()).pages).toBe(2);
        expect(stored).toMatchObject({ height: 20, width: 30 });
    });

    it('makes a very large photo smaller without cutting it', async () => {
        const large = await photo(7000, 3500).png().toBuffer();
        const { stored } = await upload('large.png', 'image/png', large);
        expect(stored).toMatchObject({ height: 3000, width: 6000 });
    });

    it('does not make a small photo larger', async () => {
        const small = await photo(40, 20).png().toBuffer();
        const { stored } = await upload('small.png', 'image/png', small);
        expect(stored).toMatchObject({ height: 20, width: 40 });
    });
});

describe('uploading another file', () => {
    it.each([
        ['menu.pdf', 'application/pdf'],
        ['page.html', 'text/html'],
        ['list.xlsx', 'application/vnd.ms-excel'],
        ['program.exe', 'application/x-msdownload'],
    ])('keeps %s as it is', async (name, kind) => {
        const data = Buffer.from('invented');
        const { file, stored } = await upload(name, kind, data);
        expect(file.equals(data)).toBe(true);
        expect(stored).toMatchObject({ filename: name });
    });

    it('takes the scripts out of a drawing', async () => {
        const drawing =
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"><script/></svg>';
        const { file } = await upload(
            'drawing.svg',
            'image/svg+xml',
            Buffer.from(drawing),
        );
        expect(file.toString()).not.toContain('script');
    });

    it('asks a description of a photo only', async () => {
        const [text] = media.fields;
        assert(text && 'validate' in text && text.validate);
        const ask = (mimeType: string) =>
            (text.validate as (value: null, about: object) => unknown)(null, {
                data: { mimeType },
                req: { t: (key: string) => key },
            });
        expect(ask('application/pdf')).toBe(true);
        expect(ask('image/webp')).toBe('validation:required');
    });
});

describe('refusing a file', () => {
    const drawing = Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 9 9"/>',
    );

    it.each([
        ['text', Buffer.from('no photo')],
        ['a drawing', drawing],
    ])('refuses %s that is called .jpg', async (_, data) => {
        const message: unknown = expect.stringContaining(
            'Deze foto kan niet worden gelezen.',
        );
        await expect(
            upload('photo.jpg', 'image/jpeg', data),
        ).rejects.toMatchObject({
            data: {
                errors: [{ message }],
            },
        });
    });

    it('gives the reason of Payload in Dutch', async () => {
        const errors = [{ message: 'Invalid file.', path: 'file' }];
        const answer = await refuseInDutch({
            error: Object.assign(new Error('x'), { data: { errors } }),
            req: { t: (key: string) => key },
        } as unknown as Parameters<typeof refuseInDutch>[0]);
        const message: unknown = expect.stringContaining('Dit bestand is');
        expect(answer?.response?.errors?.[0]).toMatchObject({
            data: { errors: [{ message }] },
        });
    });

    it('leaves the reason of another field alone', async () => {
        const error = Object.assign(new Error('x'), {
            data: { errors: [{ message: 'x', path: 'alternativeText' }] },
        });
        const answer = await refuseInDutch({
            error,
            req: { t: (key: string) => key },
        } as unknown as Parameters<typeof refuseInDutch>[0]);
        expect(answer).toBeUndefined();
    });

    it('never fetches a file from an address, and never crops', () => {
        expect(media.upload).toMatchObject({ crop: false, pasteURL: false });
    });
});
