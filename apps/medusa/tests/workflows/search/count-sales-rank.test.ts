import { randomUUID } from 'node:crypto';

import { asValue } from '@medusajs/framework/awilix';
import { createMedusaContainer } from '@medusajs/framework/utils';
import { beforeEach, expect, it, vi } from 'vitest';

import { DISH_MODULE } from '~/modules/dish/index';
import { PACKAGES_MODULE } from '~/modules/packages/index';
import { countSalesRank } from '~/workflows/search/count-sales-rank';

const { readSalesRanks } = vi.hoisted(() => ({ readSalesRanks: vi.fn() }));

vi.mock('~/workflows/search/sales-rank', () => ({
    readSalesRanks,
}));

const updateDishDetails = vi.fn();
const updatePackageDetails = vi.fn();

function row(id: string, sales_rank: number | null) {
    return { id: `row_${id}`, product_id: id, sales_rank };
}

function count() {
    const scope = createMedusaContainer();
    scope.register({
        [DISH_MODULE]: asValue({
            listDishDetails: async () => [
                row('soup', 1),
                row('wrap', 2),
                row('old', 3),
                row('never', null),
            ],
            updateDishDetails,
        }),
        [PACKAGES_MODULE]: asValue({
            listPackageDetails: async () => [row('feast', null)],
            updatePackageDetails,
        }),
    });
    return countSalesRank(scope).run({
        context: { transactionId: randomUUID() },
    });
}

beforeEach(() => {
    updateDishDetails.mockReset();
    updatePackageDetails.mockReset();
    readSalesRanks.mockReset().mockResolvedValue(
        new Map([
            ['soup', 1],
            ['feast', 2],
            ['wrap', 3],
        ]),
    );
});

it('writes only the ranks that changed', async () => {
    const { result } = await count();
    expect(result).toEqual({ changed: 3 });
    expect(updateDishDetails).toHaveBeenCalledExactlyOnceWith([
        { id: 'row_wrap', sales_rank: 3 },
        { id: 'row_old', sales_rank: null },
    ]);
    expect(updatePackageDetails).toHaveBeenCalledExactlyOnceWith([
        { id: 'row_feast', sales_rank: 2 },
    ]);
});

it('puts the old ranks back when only half was written', async () => {
    updatePackageDetails.mockRejectedValueOnce(new Error('No database'));
    await expect(count()).rejects.toThrow('No database');
    expect(updateDishDetails).toHaveBeenLastCalledWith([
        { id: 'row_wrap', sales_rank: 2 },
        { id: 'row_old', sales_rank: 3 },
    ]);
});
