import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, expect, it, vi } from 'vitest';

import { readMenuNow } from '~/workflows/menu/read-menu-now';

const { readStoredNow, readStoredPackages } = vi.hoisted(() => ({
    readStoredNow: vi.fn(),
    readStoredPackages: vi.fn(),
}));

vi.mock('~/workflows/menu/stored-catalogue', () => ({
    readStoredNow,
    readStoredPackages,
}));
vi.mock('~/workflows/menu/read-catalogue', () => ({
    assembleNow: (stored: object) => stored,
}));

const scope = {} as unknown as MedusaContainer;

beforeEach(() => {
    readStoredPackages.mockResolvedValue({
        packageDetails: [],
        packageItems: [{ product_id: 'soup' }, { product_id: 'cola' }],
    });
    readStoredNow.mockResolvedValue({
        dishes: [{ id: 'soup' }, { id: 'cola' }],
        packages: [{ id: 'box' }],
    });
});

it('reads the dishes of a package and gives only what was asked', async () => {
    const ids = ['box', 'soup', 'gone'];
    await expect(readMenuNow(scope, { ids })).resolves.toEqual({
        dishes: [{ id: 'soup' }],
        packages: [{ id: 'box' }],
    });
    expect(readStoredPackages).toHaveBeenCalledWith(scope, ids);
    expect(readStoredNow).toHaveBeenCalledWith(scope, expect.any(Date), [
        'box',
        'soup',
        'gone',
        'cola',
    ]);
});
