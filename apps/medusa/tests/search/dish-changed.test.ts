import { describe, expect, it, vi } from 'vitest';

import dishes from '~/search/dishes';
import sites from '~/search/site';
import { SITE_LISTS } from '~/workflows/search/search-lists';

const { followDishes } = vi.hoisted(() => ({ followDishes: vi.fn() }));

vi.mock('~/workflows/search/fill-list', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    followDishes,
}));

const EVENT = {
    data: { categoryIds: [], dishIds: ['dish_a'], packageIds: [] },
    name: 'shop.dish.changed',
};
const CHANGES = [{ action: 'delete', filters: { id: ['dish_a'] } }];

describe('a changed dish', () => {
    it.each([
        { definition: dishes, name: 'dishes' },
        ...Object.values(SITE_LISTS).map((name, place) => ({
            definition: sites[place],
            name,
        })),
    ])('is written to the list "$name"', async ({ definition, name }) => {
        followDishes.mockResolvedValue(CHANGES);
        expect(definition).toMatchObject({ events: [EVENT.name], name });
        await expect(
            definition?.consume?.(EVENT, {} as never),
        ).resolves.toEqual(CHANGES);
        expect(followDishes.mock.lastCall?.[1]).toBe(EVENT);
    });
});
