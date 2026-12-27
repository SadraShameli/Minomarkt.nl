import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/app/internal/moved/route';

const { redirectToShopItem } = vi.hoisted(() => ({
    redirectToShopItem: vi.fn(),
}));

vi.mock('~/server/content/redirects', () => ({ redirectToShopItem }));

const MOVED = {
    id: 'pcat_1',
    kind: 'category',
    newPath: '/product-category/nieuw/',
    oldPath: '/product-category/oud/',
};

function tell(body: unknown): Promise<Response> {
    return POST(
        new Request('http://site.example.test/internal/moved', {
            body: typeof body === 'string' ? body : JSON.stringify(body),
            method: 'POST',
        }),
    );
}

beforeEach(() => {
    redirectToShopItem.mockReset();
});

describe('a new address in the shop', () => {
    it('becomes a redirect', async () => {
        expect((await tell(MOVED)).status).toBe(204);
        expect(redirectToShopItem).toHaveBeenCalledExactlyOnceWith(MOVED);
    });

    it.each([
        'no json',
        {},
        { ...MOVED, kind: 'page' },
        { ...MOVED, oldPath: 'https://other.example.test/' },
        { ...MOVED, id: '' },
    ])('is refused: %o', async (body) => {
        expect((await tell(body)).status).toBe(400);
        expect(redirectToShopItem).not.toHaveBeenCalled();
    });

    it('fails loud, so Medusa tells it again', async () => {
        redirectToShopItem.mockRejectedValue(new Error('No database'));
        await expect(tell(MOVED)).rejects.toThrow('No database');
    });
});
