import { describe, expect, it, vi } from 'vitest';

import dishes from '~/search/dishes';
import site from '~/search/site';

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
        ['dishes', dishes],
        ['site', site],
    ])('is written to the list "%s"', async (name, definition) => {
        followDishes.mockResolvedValue(CHANGES);
        expect(definition).toMatchObject({ events: [EVENT.name], name });
        await expect(
            definition.consume?.(EVENT, {} as never),
        ).resolves.toEqual(CHANGES);
        expect(followDishes).toHaveBeenLastCalledWith(
            expect.anything(),
            EVENT,
        );
    });
});
