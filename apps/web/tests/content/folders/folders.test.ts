import type {
    CollectionConfig,
    PayloadRequest,
    SanitizedConfig,
} from 'payload';
import { describe, expect, it, vi } from 'vitest';

import { ownerOnly } from '~/content/access';
import { notBelowItself } from '~/content/folders/not-below-itself';
import { onlyEmpty } from '~/content/folders/only-empty';
import { guardFolders, nameFoldersInDutch } from '~/content/folders/settings';

vi.mock('~/environment', () => ({ environment: { MEDIA_FOLDER: '/photos' } }));

type MoveArguments = Parameters<typeof notBelowItself>[0];
type DeleteArguments = Parameters<typeof onlyEmpty>[0];

const collection = { slug: 'payload-folders' };

const PARENTS: Readonly<Record<string, number | null>> = {
    1: null,
    2: 1,
    3: 2,
    4: null,
    5: 6,
    6: 5,
};

function move(id: number | undefined, folder: unknown): Promise<unknown> {
    const findByID = ({ id: asked }: { id: number }) =>
        Promise.resolve({ folder: PARENTS[asked], id: asked });
    return Promise.resolve(
        notBelowItself({
            collection,
            data: { folder },
            operation: id === undefined ? 'create' : 'update',
            originalDoc: id === undefined ? {} : { id },
            req: { payload: { findByID } } as unknown as PayloadRequest,
        } as unknown as MoveArguments),
    );
}

function remove(photos: number, folders: number): Promise<unknown> {
    const count = ({ collection: slug }: { collection: string }) =>
        Promise.resolve({ totalDocs: slug === 'media' ? photos : folders });
    return Promise.resolve(
        onlyEmpty({
            collection,
            id: 1,
            req: { payload: { count } } as unknown as PayloadRequest,
        } as unknown as DeleteArguments),
    );
}

describe('the folder of a photo', () => {
    it('is called by its Dutch name, and other fields keep theirs', () => {
        const config = {
            collections: [
                {
                    fields: [
                        { label: 'Folder', name: 'folder' },
                        { label: 'Beschrijving', name: 'alternativeText' },
                        { name: 'changedBy' },
                    ],
                },
            ],
        } as unknown as SanitizedConfig;

        expect(nameFoldersInDutch(config).collections[0]?.fields).toEqual([
            { label: 'Map', name: 'folder' },
            { label: 'Beschrijving', name: 'alternativeText' },
            { name: 'changedBy' },
        ]);
    });
});

describe('moving a folder', () => {
    it.each([
        ['itself', 1],
        ['its child', 2],
        ['its grandchild', 3],
        ['its child, given as text', '2'],
        ['its child, given as a record', { id: 2 }],
    ])('is refused into %s', async (_, folder) => {
        const message: unknown = expect.stringContaining(
            'Een map kan niet in zichzelf staan',
        );
        await expect(move(1, folder)).rejects.toMatchObject({
            isPublic: true,
            message,
            status: 400,
        });
    });

    it.each([
        ['another folder', 1, 4],
        ['the folder above its own', 3, 1],
        ['the top', 3, null],
    ])('is allowed to %s', async (_, id, folder) => {
        await expect(move(id, folder)).resolves.toBeUndefined();
    });

    it('is not asked for a new folder', async () => {
        await expect(move(undefined, 3)).resolves.toBeUndefined();
    });

    it('ends when older folders stand in a circle', async () => {
        await expect(move(1, 5)).resolves.toBeUndefined();
    });
});

describe('deleting a folder', () => {
    it('is allowed when it is empty', async () => {
        await expect(remove(0, 0)).resolves.toBeUndefined();
    });

    it.each([
        [1, 0, 'zit nog 1 bestand.'],
        [0, 1, 'zit nog 1 map.'],
        [3, 0, 'zitten nog 3 bestanden.'],
        [3, 2, 'zitten nog 3 bestanden en 2 mappen.'],
    ])(
        'is refused with %i photos and %i folders in it',
        async (photos, folders, reason) => {
            const message: unknown = expect.stringContaining(reason);
            await expect(remove(photos, folders)).rejects.toMatchObject({
                isPublic: true,
                message,
                status: 400,
            });
        },
    );
});

describe('the folders of Payload', () => {
    const ofPayload = vi.fn();
    const guarded = guardFolders({
        collection: {
            fields: [],
            hooks: { beforeDelete: [ofPayload], beforeValidate: [ofPayload] },
            slug: 'payload-folders',
        } satisfies CollectionConfig,
    });

    it('are for the owner', () => {
        expect(guarded.access).toEqual({
            create: ownerOnly,
            delete: ownerOnly,
            read: ownerOnly,
            update: ownerOnly,
        });
    });

    it('are checked before Payload changes or deletes anything', () => {
        expect(guarded.hooks).toEqual({
            beforeDelete: [onlyEmpty, ofPayload],
            beforeValidate: [notBelowItself, ofPayload],
        });
    });
});
