import type { SubscriberArgs } from '@medusajs/framework';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import listener, { config } from '../../../src/subscribers/catalogue/changed.ts';

const doubles = vi.hoisted(() => ({
    dishesInPriceList: vi.fn(),
    dishesLinkedTo: vi.fn(),
    dishesWithPriceSets: vi.fn(),
    dishesWithStockLevel: vi.fn(),
    dishesWithVariants: vi.fn(),
    readSubjects: vi.fn(),
    sendDishChanged: vi.fn(),
}));

vi.mock('../../../src/workflows/catalogue/affected-dishes.ts', () => doubles);
vi.mock('../../../src/workflows/catalogue/subjects.ts', () => doubles);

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
    for (const find of [
        doubles.dishesInPriceList,
        doubles.dishesLinkedTo,
        doubles.dishesWithPriceSets,
        doubles.dishesWithStockLevel,
        doubles.dishesWithVariants,
    ]) {
        find.mockResolvedValue(['prod_found']);
    }
});

describe('a change in the catalogue', () => {
    it.each([
        ['product.created', 'one', []],
        ['product.updated', 'one', []],
        ['product.deleted', 'one', []],
        ['product-variant.created', 'prod_found', []],
        ['product-variant.updated', 'prod_found', []],
        ['product-variant.deleted', 'prod_found', []],
        ['product-tag.updated', 'prod_found', []],
        ['product-category.created', 'prod_found', ['one']],
        ['product-category.updated', 'prod_found', ['one']],
        ['product-category.deleted', 'prod_found', ['one']],
        ['price-list.created', 'prod_found', []],
        ['price-list.updated', 'prod_found', []],
        ['price-list.deleted', 'prod_found', []],
        ['price-list.prices_added', 'prod_found', []],
        ['price-list.prices_updated', 'prod_found', []],
        ['price-list.prices_removed', 'prod_found', []],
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

    it('takes the prices that Medusa names', async () => {
        await hear('price-list.prices_removed', {
            id: 'one',
            price_set_ids: ['pset_1'],
        });
        expect(doubles.dishesWithPriceSets).toHaveBeenCalledWith(scope, [
            'pset_1',
        ]);
        expect(doubles.dishesInPriceList).not.toHaveBeenCalled();
    });
});
