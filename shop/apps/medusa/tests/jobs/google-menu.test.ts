import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateGoogle } from '../../src/jobs/google-menu.ts';

const calls = vi.hoisted(() => ({
    compareProducts: vi.fn(),
    listJobRuns: vi.fn(),
    syncMenu: vi.fn(),
}));

vi.mock(
    '../../src/workflows/google/compare-products.ts',
    async (original) => ({
        ...(await original<object>()),
        compareProducts: calls.compareProducts,
    }),
);
vi.mock('../../src/workflows/google/sync-google-menu.ts', () => ({
    syncGoogleMenu: () => ({ run: calls.syncMenu }),
}));

const scope = {
    resolve: () => ({ listJobRuns: calls.listJobRuns }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    calls.compareProducts.mockResolvedValue({ state: 'off' });
    calls.listJobRuns.mockResolvedValue([]);
    calls.syncMenu.mockResolvedValue({ result: { state: 'off' } });
});

describe('the hourly work for Google', () => {
    it('compares the dishes also when the menu is switched off', async () => {
        expect(await updateGoogle(scope)).toEqual({
            menu: { state: 'off' },
            products: { state: 'off' },
        });
        expect(calls.compareProducts).toHaveBeenCalledWith(scope, {
            lastVerdict: null,
        });
    });

    it('passes on the verdict of the last turn', async () => {
        const verdict = { day: '2027-01-09', refused: 0, shown: [] };
        calls.listJobRuns.mockResolvedValue([
            { result: { menu: {}, products: { verdict } } },
        ]);
        await updateGoogle(scope);
        expect(calls.compareProducts).toHaveBeenCalledWith(scope, {
            lastVerdict: verdict,
        });
    });

    it('sends the menu when the dishes fail, and fails after that', async () => {
        calls.compareProducts.mockRejectedValue(new Error('dishes'));
        await expect(updateGoogle(scope)).rejects.toThrow('dishes');
        expect(calls.syncMenu).toHaveBeenCalledOnce();
    });
});
