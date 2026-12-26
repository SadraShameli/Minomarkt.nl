import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it, vi } from 'vitest';

import { readDishPhotos } from '../../../src/workflows/messages/dish-photos.ts';

it('takes the first photo of each dish, asked once', async () => {
    const listProducts = vi.fn(async () => [
        {
            id: 'prod_one',
            images: [
                { id: 'img_2', metadata: null, rank: 1, url: '/two.webp' },
                {
                    id: 'img_1',
                    metadata: { photo_id: 7 },
                    rank: 0,
                    url: '/one.webp',
                },
            ],
        },
        { id: 'prod_bare', images: [] },
    ]);
    const scope = {
        resolve: () => ({ listProducts }),
    } as unknown as MedusaContainer;
    const photos = await readDishPhotos(scope, [
        'prod_one',
        'prod_bare',
        'prod_one',
    ]);
    expect([...photos]).toEqual([
        ['prod_one', { address: '/one.webp', alternativeText: '', id: '7' }],
    ]);
    expect(listProducts).toHaveBeenCalledExactlyOnceWith(
        { id: ['prod_one', 'prod_bare'] },
        { relations: ['images'], select: ['id'], take: 2 },
    );
});
