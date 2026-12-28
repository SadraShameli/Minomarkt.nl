import type { SubscriberArgs } from '@medusajs/framework';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import listener, { config } from '~/subscribers/catalogue/changed';

const doubles = vi.hoisted(() => ({
    dishesLinkedTo: vi.fn(),
    dishesWithStockLevel: vi.fn(),
    readSubjects: vi.fn(),
    sendDishChanged: vi.fn(),
    touchedByTranslation: vi.fn(),
}));

vi.mock('~/workflows/catalogue/affected-dishes', () => doubles);
vi.mock('~/workflows/catalogue/subjects', () => doubles);
vi.mock('~/workflows/catalogue/translated-dishes', () => doubles);

const scope = { resolve: () => ({ error: vi.fn() }) };

function hear(name: string, data: unknown): Promise<void> {
    return listener({
        container: scope,
        event: { data, name },
        pluginOptions: {},
    } as unknown as SubscriberArgs);
}

beforeEach(() => {
    vi.resetAllMocks();
    doubles.readSubjects.mockImplementation(
        async (_scope: unknown, ids: readonly string[]) =>
            ids.map((productId) => ({ productId, subject: 'dish' })),
    );
    doubles.dishesLinkedTo.mockResolvedValue(['prod_found']);
    doubles.touchedByTranslation.mockResolvedValue({
        categoryIds: ['cat_found'],
        productIds: ['prod_found'],
    });
    doubles.dishesWithStockLevel.mockResolvedValue(['prod_found']);
});

describe('a change in the catalogue', () => {
    it.each([
        ['product.updated', 'one', []],
        ['product.deleted', 'one', []],
        ['product-tag.updated', 'prod_found', []],
        ['product-category.created', 'prod_found', ['one']],
        ['product-category.updated', 'prod_found', ['one']],
        ['product-category.deleted', 'prod_found', ['one']],
        ['translation.created', 'prod_found', ['cat_found']],
        ['translation.updated', 'prod_found', ['cat_found']],
        ['translation.deleted', 'prod_found', ['cat_found']],
        ['inventory.inventory-level.created', 'prod_found', []],
        ['inventory.inventory-level.updated', 'prod_found', []],
        ['inventory.inventory-level.deleted', 'prod_found', []],
    ])('%s is told once', async (name, productId, categoryIds) => {
        expect(config.event).toContain(name);
        await hear(name, { id: 'one' });
        expect(doubles.sendDishChanged).toHaveBeenCalledTimes(1);
        expect(doubles.sendDishChanged).toHaveBeenCalledWith(
            scope,
            [{ productId, subject: 'dish' }],
            undefined,
            categoryIds,
        );
    });

    it('also finds a dish that is just deleted', async () => {
        await hear('product.deleted', { id: 'one' });
        expect(doubles.readSubjects).toHaveBeenCalledWith(scope, ['one'], {
            withDeleted: true,
        });
    });
});
