import { describe, expect, it, vi } from 'vitest';

import {
    findOldPhoto,
    type OldPhotoQuestion,
} from '~/features/addresses/old-photo';

const FOLDER = '/wp-content/uploads/2025/03';

const PHOTOS = [
    { id: '7', oldAddress: `${FOLDER}/pizza.jpg`, oldId: 70 },
    { id: '8', oldAddress: `${FOLDER}/oven-scaled.jpg`, oldId: 80 },
    { id: '9', oldAddress: `${FOLDER}/poster-300x200.png`, oldId: 90 },
    { id: '10', oldAddress: `${FOLDER}/staand-rotated.jpg`, oldId: 100 },
];

const find = vi.fn((question: OldPhotoQuestion) => {
    const found = PHOTOS.find((photo) =>
        'oldId' in question
            ? photo.oldId === question.oldId
            : photo.oldAddress === question.oldAddress,
    );
    return Promise.resolve(
        found === undefined
            ? null
            : {
                  address: `/api/media/file/${found.id}.webp`,
                  alternativeText: '',
                  id: found.id,
              },
    );
});

describe('an old photo address', () => {
    it.each([
        ['its full name', `${FOLDER}/pizza.jpg`, '7'],
        ['a small copy', `${FOLDER}/pizza-300x200.jpg`, '7'],
        ['a copy of a large photo', `${FOLDER}/oven-scaled-480x270.jpg`, '8'],
        ['a cropped copy of a large photo', `${FOLDER}/oven-150x150.jpg`, '8'],
        ['the original of a large photo', `${FOLDER}/oven.jpg`, '8'],
        ['the original of a turned photo', `${FOLDER}/staand.jpg`, '10'],
        ['a name that looks like a copy', `${FOLDER}/poster-300x200.png`, '9'],
        [
            'an AVIF copy',
            '/wp-content/uploads/mino-avif/70-0a1b2c3d/pizza-480x320.jpg.avif',
            '7',
        ],
    ])('finds the photo by %s', async (_name, address, id) => {
        expect((await findOldPhoto(address, find))?.id).toBe(id);
    });

    it.each([
        `${FOLDER}/niets.jpg`,
        '/wp-content/uploads/2024/01/pizza.jpg',
        '/wp-content/uploads/mino-avif/71-0a1b2c3d/pizza.jpg.avif',
        '/wp-content/uploads/zonder-punt',
    ])('knows no photo at %s', async (address) => {
        expect(await findOldPhoto(address, find)).toBeNull();
    });

    it('does not call a fault an unknown photo', async () => {
        const broken = () => Promise.reject(new Error('No answer'));
        await expect(
            findOldPhoto(`${FOLDER}/pizza.jpg`, broken),
        ).rejects.toThrow('No answer');
    });
});
