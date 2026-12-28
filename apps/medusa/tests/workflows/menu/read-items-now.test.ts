import type { MedusaContainer } from '@medusajs/framework/types';
import {
    DishAvailability,
    PriceRule,
} from '@minomarkt/shared/values/catalogue';
import { beforeEach, expect, it, vi } from 'vitest';

import { readItemsNow } from '~/workflows/menu/read-items-now';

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

const PRICE = { priceCents: 500, requiredCents: 0 };
const DISH = {
    ...PRICE,
    availability: DishAvailability.Available,
    choiceGroups: [{ choices: [], id: 'sauce' }],
    offer: null,
    preorder: null,
    priceFrom: false,
    stock: null,
};
const BOX = {
    ...PRICE,
    available: true,
    dishesCents: 500,
    id: 'box',
    price: { rule: PriceRule.Sum },
    savingCents: 0,
    unavailableDishIds: [],
};
const scope = {} as unknown as MedusaContainer;

beforeEach(() => {
    readStoredPackages.mockResolvedValue({
        packageDetails: [],
        packageItems: [{ product_id: 'soup' }, { product_id: 'cola' }],
    });
    readStoredNow.mockResolvedValue({
        dishes: [
            { ...DISH, id: 'soup' },
            { ...DISH, id: 'cola' },
        ],
        packages: [BOX],
    });
});

it('reads the dishes of a package and gives only what was asked', async () => {
    const ids = ['box', 'soup', 'gone'];
    await expect(readItemsNow(scope, { ids })).resolves.toEqual({
        dishes: [{ ...DISH, id: 'soup' }],
        packages: [BOX],
    });
    expect(readStoredPackages).toHaveBeenCalledWith(scope, ids);
    expect(readStoredNow).toHaveBeenCalledWith(scope, expect.any(Date), [
        'box',
        'soup',
        'gone',
        'cola',
    ]);
});
