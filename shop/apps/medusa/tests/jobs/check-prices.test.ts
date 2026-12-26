import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { comparePrices } from '../../src/jobs/check-prices.ts';

const { keepPrices } = vi.hoisted(() => ({
    keepPrices:
        vi.fn<(scope: unknown, ids: readonly string[]) => Promise<void>>(),
}));

vi.mock('../../src/lib/jobs/run-job.ts', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));

vi.mock('../../src/workflows/catalogue/write-price-change.ts', () => ({
    keepPrices,
}));

function makeScope(count: number): MedusaContainer {
    const variants = Array.from({ length: count }, (_, index) => ({
        id: `variant_${index}`,
    }));
    const graph = async ({
        pagination,
    }: {
        pagination: { skip: number; take: number };
    }) => ({
        data: variants.slice(
            pagination.skip,
            pagination.skip + pagination.take,
        ),
    });
    return { resolve: () => ({ graph }) } as unknown as MedusaContainer;
}

beforeEach(() => {
    keepPrices.mockReset().mockResolvedValue();
});

describe('check-prices', () => {
    it.each([0, 1, 200, 450])('compares all of %i prices', async (count) => {
        await comparePrices(makeScope(count));
        const seen = keepPrices.mock.calls.flatMap(([, ids]) => ids);
        expect(new Set(seen).size).toBe(count);
        expect(seen).toHaveLength(count);
    });
});
