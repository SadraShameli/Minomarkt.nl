import { describe, expect, it } from 'vitest';

import { photoFromMedia } from '~/content/utilities/photo-from-media';

const RECORD = {
    alternativeText: 'Pizza met champignons',
    filename: 'pizza.webp',
    focalX: 0,
    focalY: 80,
    height: 800,
    id: 7,
    onlyDecoration: false,
    url: '/api/media/file/pizza.webp',
    width: 1200,
};

describe('photoFromMedia', () => {
    it('gives what a page needs, and nothing else', () => {
        expect(photoFromMedia(RECORD)).toEqual({
            address: '/api/media/file/pizza.webp',
            alternativeText: 'Pizza met champignons',
            focus: { x: 0, y: 80 },
            height: 800,
            id: '7',
            width: 1200,
        });
    });

    it('has no text for a photo that is only decoration', () => {
        expect(
            photoFromMedia({ ...RECORD, onlyDecoration: true }),
        ).toMatchObject({ alternativeText: '' });
    });

    it('looks at the middle without a focus point', () => {
        expect(
            photoFromMedia({ ...RECORD, focalX: null, focalY: null }),
        ).toMatchObject({ focus: { x: 50, y: 50 } });
    });

    it.each([null, undefined])('gives nothing for %s', (record) => {
        expect(photoFromMedia(record)).toBeNull();
    });

    it.each([7, { ...RECORD, url: 'https://evil.example.test/a.webp' }])(
        'stops at %o',
        (record) => {
            expect(() => photoFromMedia(record)).toThrow();
        },
    );
});
