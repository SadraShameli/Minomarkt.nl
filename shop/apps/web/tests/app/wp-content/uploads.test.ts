import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '~/app/wp-content/uploads/[...file]/route';

const { readOldPhoto, SITE } = vi.hoisted(() => ({
    readOldPhoto: vi.fn(),
    SITE: 'https://shop.example.test',
}));

vi.mock('~/environment', () => ({ environment: { SITE_ADDRESS: SITE } }));
vi.mock('~/server/content', () => ({ readOldPhoto }));

const ADDRESS =
    'http://web.internal:3000/wp-content/uploads/2025/03/caf%C3%A9.jpg';

beforeEach(() => {
    readOldPhoto.mockReset();
});

describe('the old folder of photos', () => {
    it('goes to the photo for good', async () => {
        readOldPhoto.mockResolvedValue({
            address: '/api/media/file/cafe.webp',
            alternativeText: '',
            id: '7',
        });
        const response = await GET(new NextRequest(ADDRESS));
        expect(readOldPhoto).toHaveBeenCalledWith({
            oldAddress: '/wp-content/uploads/2025/03/café.jpg',
        });
        expect(response.status).toBe(308);
        expect(response.headers.get('location')).toBe(
            `${SITE}/api/media/file/cafe.webp`,
        );
    });

    it('answers 404 for a name that is not there', async () => {
        readOldPhoto.mockResolvedValue(null);
        const response = await GET(new NextRequest(ADDRESS));
        expect(response.status).toBe(404);
    });

    it('does not call a fault an unknown photo', async () => {
        readOldPhoto.mockRejectedValue(new Error('No answer'));
        await expect(GET(new NextRequest(ADDRESS))).rejects.toThrow(
            'No answer',
        );
    });
});
