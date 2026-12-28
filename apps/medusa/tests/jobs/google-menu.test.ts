import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { updateGoogle } from '~/jobs/google-menu';

const calls = vi.hoisted(() => ({
    compareProducts: vi.fn(),
    listJobRuns: vi.fn(),
    syncMenu: vi.fn(),
}));

vi.mock('~/workflows/google/compare-products', async (original) => ({
    ...(await original<object>()),
    compareProducts: calls.compareProducts,
}));
vi.mock('~/workflows/google/sync-google-menu', () => ({
    syncGoogleMenu: calls.syncMenu,
}));

const scope = {
    resolve: () => ({ listJobRuns: calls.listJobRuns }),
} as unknown as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    calls.compareProducts.mockResolvedValue({ state: 'off' });
    calls.listJobRuns.mockResolvedValue([]);
    calls.syncMenu.mockResolvedValue({ state: 'off' });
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
        const fault = new Error('dishes');
        calls.compareProducts.mockRejectedValue(fault);
        await expect(updateGoogle(scope)).rejects.toMatchObject({
            errors: [fault],
        });
        expect(calls.syncMenu).toHaveBeenCalledOnce();
    });
});
