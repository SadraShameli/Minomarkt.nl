import { rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { Role } from '@minomarkt/shared/values/people';
import type { PayloadRequest } from 'payload';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    holdReplacedPhoto,
    keepReplacedPhoto,
    putEarlierPhotoBack,
} from '~/content/hooks/earlier-photo';

const { folder } = await vi.hoisted(async () => {
    const files = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { default: path } = await import('node:path');
    const made = files.mkdtempSync(path.join(tmpdir(), 'minomarkt-earlier-'));
    files.mkdirSync(path.join(made, 'earlier'));
    return { folder: made };
});

vi.mock('~/environment', () => ({ environment: { PHOTOS_FOLDER: folder } }));

const PHOTO = {
    alternativeText: 'Pizza',
    filename: 'oud.webp',
    focalX: 20,
    focalY: 80,
    id: 7,
    mimeType: 'image/webp',
    onlyDecoration: false,
};
const EARLIER = {
    ...PHOTO,
    id: 3,
    photoFocalX: 20,
    photoFocalY: 80,
    photoId: 7,
};

const payload = {
    create: vi.fn(),
    delete: vi.fn(),
    find: vi.fn(),
    findByID: vi.fn(),
    update: vi.fn(),
};

function requestOf(more: object = {}): PayloadRequest {
    return {
        context: {},
        payload,
        routeParams: { id: '7' },
        t: (key: string) => key,
        transactionID: 't',
        ...more,
    } as unknown as PayloadRequest;
}

const owner = {
    _strategy: 'medusa-staff',
    medusaId: 'user_1',
    role: Role.Owner,
};

async function replace(filename: string, req: PayloadRequest) {
    await holdReplacedPhoto({
        args: { id: 7 },
        operation: 'update',
        req,
    } as unknown as Parameters<typeof holdReplacedPhoto>[0]);
    await keepReplacedPhoto({
        doc: { ...PHOTO, filename },
        req,
    } as unknown as Parameters<typeof keepReplacedPhoto>[0]);
}

beforeEach(() => {
    vi.resetAllMocks();
    payload.findByID.mockResolvedValue(PHOTO);
    payload.find.mockResolvedValue({ docs: [EARLIER] });
    writeFileSync(path.join(folder, 'oud.webp'), 'oude foto');
    writeFileSync(path.join(folder, 'earlier/oud.webp'), 'oude foto');
});

afterAll(() => {
    rmSync(folder, { force: true, recursive: true });
});

describe('a replaced photo', () => {
    const file = { name: 'nieuw.jpg' };

    it('is kept with its description and focus', async () => {
        await replace('nieuw.webp', requestOf({ file }));
        const context: unknown = expect.objectContaining({
            exactBytes: Buffer.from('oude foto'),
        });
        const kept: unknown = expect.objectContaining({
            data: Buffer.from('oude foto'),
            name: 'oud.webp',
        });
        expect(payload.create).toHaveBeenCalledWith(
            expect.objectContaining({
                collection: 'earlier-photos',
                context,
                data: {
                    alternativeText: 'Pizza',
                    onlyDecoration: false,
                    photoFocalX: 20,
                    photoFocalY: 80,
                    photoId: 7,
                },
                file: kept,
            }),
        );
    });

    it('is not kept when only the text changes', async () => {
        await replace('oud.webp', requestOf());
        await replace('oud.webp', requestOf({ file }));
        expect(payload.create).not.toHaveBeenCalled();
    });

    it('can be replaced when its own file was already gone', async () => {
        rmSync(path.join(folder, 'oud.webp'));
        await replace('nieuw.webp', requestOf({ file }));
        expect(payload.create).not.toHaveBeenCalled();
    });
});

describe('putting it back', () => {
    it('goes through an ordinary change by the owner', async () => {
        const answer = await putEarlierPhotoBack(requestOf({ user: owner }));
        expect(answer.status).toBe(200);
        const file: unknown = expect.objectContaining({
            data: Buffer.from('oude foto'),
        });
        expect(payload.update).toHaveBeenCalledWith(
            expect.objectContaining({
                context: { exactBytes: Buffer.from('oude foto') },
                data: {
                    alternativeText: 'Pizza',
                    focalX: 20,
                    focalY: 80,
                    onlyDecoration: false,
                },
                file,
                id: 7,
                overrideAccess: false,
                user: owner,
            }),
        );
        expect(payload.delete).toHaveBeenCalledWith(
            expect.objectContaining({ collection: 'earlier-photos', id: 3 }),
        );
    });

    it('is refused for others and without an earlier photo', async () => {
        await expect(
            putEarlierPhotoBack(requestOf({ user: null })),
        ).rejects.toThrow();
        payload.find.mockResolvedValue({ docs: [] });
        await expect(
            putEarlierPhotoBack(requestOf({ user: owner })),
        ).rejects.toThrow('geen vorige foto');
        expect(payload.update).not.toHaveBeenCalled();
    });

    it('keeps the earlier photo when the change fails', async () => {
        payload.update.mockRejectedValue(new Error('No answer'));
        await expect(
            putEarlierPhotoBack(requestOf({ user: owner })),
        ).rejects.toThrow('No answer');
        expect(payload.delete).not.toHaveBeenCalled();
    });
});
