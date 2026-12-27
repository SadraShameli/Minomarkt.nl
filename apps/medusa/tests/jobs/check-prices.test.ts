import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { comparePrices } from '~/jobs/check-prices';

const { keepPrices } = vi.hoisted(() => ({
    keepPrices:
        vi.fn<(scope: unknown, ids: readonly string[]) => Promise<void>>(),
}));

vi.mock('~/lib/jobs/run-job', () => ({
    defineJob: (job: object) => Object.assign(async () => {}, { config: job }),
}));

vi.mock('~/workflows/catalogue/write-price-change', () => ({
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

    it('compares the others when one price is broken', async () => {
        keepPrices.mockImplementation(async (_scope, ids) => {
            if (ids.includes('variant_1')) {
                throw new Error('invented fault');
            }
        });
        await expect(comparePrices(makeScope(201))).rejects.toThrow(
            AggregateError,
        );
        const good = await Promise.all(
            keepPrices.mock.results.map(async ({ value }, index) => {
                const isGood = await value.then(
                    () => true,
                    () => false,
                );
                return isGood ? (keepPrices.mock.calls[index]?.[1] ?? []) : [];
            }),
        );
        expect(new Set(good.flat()).size).toBe(200);
    });
});
