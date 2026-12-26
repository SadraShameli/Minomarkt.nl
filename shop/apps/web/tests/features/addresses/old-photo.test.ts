import { describe, expect, it } from 'vitest';

import { findOldPhoto } from '~/features/addresses/old-photo';

const FOLDER = '/wp-content/uploads/2025/03';
const AVIF_FOLDER = '/wp-content/uploads/mino-avif/70-0a1b2c3d';

const PHOTOS = new Map(
    [
        [`${FOLDER}/pizza.jpg`, '7'] as const,
        [`${FOLDER}/oven-scaled.jpg`, '8'] as const,
        [`${FOLDER}/poster-300x200.png`, '9'] as const,
        [`${FOLDER}/staand-rotated.jpg`, '10'] as const,
        [`${FOLDER}/zaak.jpg`, '11'] as const,
        ['/wp-content/uploads/2026/01/zaak.jpg', '12'] as const,
    ].map(([address, id]) => [
        address,
        { address: `/api/media/file/${id}.webp`, alternativeText: '', id },
    ]),
);

describe('an old photo address', () => {
    it.each([
        ['its full name', `${FOLDER}/pizza.jpg`, '7'],
        ['a small copy', `${FOLDER}/pizza-300x200.jpg`, '7'],
        ['a copy of a large photo', `${FOLDER}/oven-scaled-480x270.jpg`, '8'],
        ['a cropped copy of a large photo', `${FOLDER}/oven-150x150.jpg`, '8'],
        ['the original of a large photo', `${FOLDER}/oven.jpg`, '8'],
        ['the original of a turned photo', `${FOLDER}/staand.jpg`, '10'],
        ['a name that looks like a copy', `${FOLDER}/poster-300x200.png`, '9'],
        ['the same name in another month', `${FOLDER}/zaak-300x200.jpg`, '11'],
        ['an AVIF copy', `${AVIF_FOLDER}/pizza-480x320.jpg.avif`, '7'],
        [
            'an AVIF copy of a large photo',
            `${AVIF_FOLDER}/oven-scaled-480x270.jpg.avif`,
            '8',
        ],
    ])('finds the photo by %s', (_name, address, id) => {
        expect(findOldPhoto(address, PHOTOS)?.id).toBe(id);
    });

    it.each([
        ['an unknown name', `${FOLDER}/niets.jpg`],
        ['another month', '/wp-content/uploads/2024/01/pizza.jpg'],
        ['an unknown AVIF copy', `${AVIF_FOLDER}/niets.jpg.avif`],
        ['an AVIF copy that fits two photos', `${AVIF_FOLDER}/zaak.jpg.avif`],
        ['a name without a dot', '/wp-content/uploads/zonder-punt'],
    ])('finds nothing by %s', (_name, address) => {
        expect(findOldPhoto(address, PHOTOS)).toBeNull();
    });
});
