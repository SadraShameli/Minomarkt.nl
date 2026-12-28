import { captureError } from '@minomarkt/observability/logger';
import type { Field, PayloadRequest, SanitizedConfig } from 'payload';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { markChange, passOnChange } from '~/content/hooks/photo-changed';
import { hasPhoto, refuseUsedPhoto } from '~/content/hooks/photo-in-use';

const { readPhotoUses, sendNewPhoto } = vi.hoisted(() => ({
    readPhotoUses: vi.fn(),
    sendNewPhoto: vi.fn(),
}));

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));

vi.mock('~/content/utilities/ask-shop-about-photo', () => ({
    readPhotoUses,
    sendNewPhoto,
}));

vi.mock('~/content/lists/blocks', () => ({
    blocks: [
        {
            fields: [{ name: 'photo', relationTo: 'media', type: 'upload' }],
            slug: 'banner',
        },
    ],
}));

const PHOTO = {
    alternativeText: 'Pizza',
    changedBy: null as string | null,
    filename: 'pizza.webp',
    focalX: 50,
    focalY: 50,
    height: 600,
    id: 7,
    mimeType: 'image/webp',
    onlyDecoration: false,
    url: '/api/media/file/pizza.webp',
    waitsForShop: false,
    width: 900,
};
const WAITING = { ...PHOTO, changedBy: 'user_invented', waitsForShop: true };

const updateOne = vi.fn();
const find = vi.fn();
const findByID = vi.fn();
const findGlobal = vi.fn();

const PAGE_FIELDS: Field[] = [
    { name: 'title', type: 'text' },
    { name: 'photo', relationTo: 'media', type: 'upload' },
    {
        fields: [{ name: 'image', relationTo: 'media', type: 'upload' }],
        name: 'items',
        type: 'array',
    },
    { name: 'text', type: 'richText' },
];

const config = {
    collections: [
        { admin: { useAsTitle: 'title' }, fields: PAGE_FIELDS, slug: 'pages' },
    ],
    globals: [],
    routes: { admin: '/admin' },
} as unknown as SanitizedConfig;

const req = {
    payload: { config, db: { updateOne }, find, findByID, findGlobal },
    user: { medusaId: 'user_invented' },
} as unknown as PayloadRequest;

function mark(data: object, originalDoc?: object): unknown {
    return markChange({
        data,
        operation: originalDoc === undefined ? 'create' : 'update',
        originalDoc,
        req,
    } as unknown as Parameters<typeof markChange>[0]);
}

function passOn({ changedBy, ...doc }: typeof PHOTO): unknown {
    findByID.mockResolvedValue({ ...doc, changedBy });
    return passOnChange({
        doc,
        req,
    } as unknown as Parameters<typeof passOnChange>[0]);
}

async function remove(): Promise<string | null> {
    try {
        await refuseUsedPhoto({
            id: 7,
            req,
        } as unknown as Parameters<typeof refuseUsedPhoto>[0]);
        return null;
    } catch (error) {
        return error instanceof Error ? error.message : 'unknown';
    }
}

beforeEach(() => {
    vi.resetAllMocks();
    find.mockResolvedValue({ docs: [] });
    readPhotoUses.mockResolvedValue([]);
});

describe('a change of a photo', () => {
    it.each([
        ['file', { filename: 'new.webp' }],
        ['description', { alternativeText: 'Lasagne' }],
        ['focus point', { focalX: 10 }],
    ])('is marked for another %s', (_, change) => {
        expect(mark({ ...PHOTO, ...change }, PHOTO)).toMatchObject({
            changedBy: 'user_invented',
            waitsForShop: true,
        });
    });

    it('is not marked for a new photo or another folder', () => {
        expect(mark(PHOTO)).toMatchObject({ waitsForShop: false });
        expect(mark({ ...PHOTO, folder: 3 }, PHOTO)).toMatchObject({
            waitsForShop: false,
        });
    });

    it('is not marked for another file', () => {
        const pdf = { ...PHOTO, mimeType: 'application/pdf' };
        expect(mark({ ...pdf, filename: 'new.pdf' }, pdf)).toMatchObject({
            waitsForShop: false,
        });
    });

    it('is passed on, and the mark goes', async () => {
        expect(await passOn(WAITING)).toMatchObject({ waitsForShop: false });
        expect(sendNewPhoto).toHaveBeenCalledWith(
            {
                address: PHOTO.url,
                alternativeText: 'Pizza',
                focus: { x: 50, y: 50 },
                height: 600,
                id: '7',
                width: 900,
            },
            'user_invented',
        );
        expect(findByID).toHaveBeenCalledWith(
            expect.objectContaining({ id: 7, showHiddenFields: true }),
        );
        expect(updateOne).toHaveBeenCalledWith(
            expect.objectContaining({
                data: { changedBy: null, waitsForShop: false },
                id: 7,
            }),
        );
    });

    it('stays saved with its mark when the shop is silent', async () => {
        sendNewPhoto.mockRejectedValue(new Error('no answer'));
        expect(await passOn(WAITING)).toMatchObject({ waitsForShop: true });
        expect(updateOne).not.toHaveBeenCalled();
        expect(captureError).toHaveBeenCalledOnce();
    });

    it('asks nothing of the shop without a mark', async () => {
        await passOn(PHOTO);
        expect(sendNewPhoto).not.toHaveBeenCalled();
    });
});

describe('a photo in the content', () => {
    const inText = (node: object) => ({
        text: { root: { children: [{ children: [node], type: 'paragraph' }] } },
    });

    it.each([
        ['a field', { photo: 7 }],
        ['a list', { items: [{ image: 1 }, { image: 7 }] }],
        ['a text', inText({ relationTo: 'media', type: 'upload', value: 7 })],
        [
            'a link in a text',
            inText({
                fields: { doc: { relationTo: 'media', value: 7 } },
                type: 'link',
            }),
        ],
        [
            'a block in a text',
            inText({
                fields: { blockType: 'banner', photo: 7 },
                type: 'block',
            }),
        ],
    ])('is found in %s', (_, page) => {
        expect(hasPhoto(PAGE_FIELDS, page, 7, config)).toBe(true);
        expect(hasPhoto(PAGE_FIELDS, page, 8, config)).toBe(false);
    });
});

describe('removing a photo', () => {
    it('goes on when nothing uses it', async () => {
        expect(await remove()).toBeNull();
    });

    it('is refused for a dish and for a draft of a page', async () => {
        readPhotoUses.mockResolvedValue([
            { name: 'Margherita', place: 'product' },
            { name: '', place: 'company' },
        ]);
        find.mockImplementation(({ draft }: { draft: boolean }) =>
            Promise.resolve({
                docs: draft ? [{ id: 1, photo: 7, title: 'Over ons' }] : [],
            }),
        );
        expect(await remove()).toBe(
            'Dit bestand is nog in gebruik bij: Margherita, het logo van de winkel, Over ons. Kies daar eerst iets anders.',
        );
    });

    it('is refused when the shop does not answer', async () => {
        readPhotoUses.mockRejectedValue(new Error('no answer'));
        expect(await remove()).toContain('nu niet nakijken');
    });
});
