import type { MedusaContainer } from '@medusajs/framework/types';
import { expect, it, vi } from 'vitest';

import { comparePrices } from '~/jobs/check-prices';

const { keepPrices } = vi.hoisted(() => ({ keepPrices: vi.fn() }));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: (job: object) => Object.assign(vi.fn(), { config: job }),
}));

vi.mock('~/workflows/catalogue/write-price-change', () => ({ keepPrices }));

it('compares every price at once, and says so when one is broken', async () => {
    const listProductVariants = vi.fn(async () => [{ id: 'a' }, { id: 'b' }]);
    const scope = {
        resolve: () => ({ listProductVariants }),
    } as unknown as MedusaContainer;
    await comparePrices(scope);
    expect(listProductVariants).toHaveBeenCalledWith(
        {},
        { select: ['id'], take: null },
    );
    expect(keepPrices).toHaveBeenCalledExactlyOnceWith(scope, ['a', 'b']);

    keepPrices.mockRejectedValue(new Error('invented fault'));
    await expect(comparePrices(scope)).rejects.toThrow('invented fault');
});
