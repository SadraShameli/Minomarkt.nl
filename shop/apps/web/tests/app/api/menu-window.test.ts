import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { DepositMode } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    readDishWindow,
    readPackageWindow,
} from '~/app/api/menu/read-window';

import { sampleDish, samplePackage } from '@minomarkt/web/tests/sample-dish';

const shop = vi.hoisted(() => ({
    readDish: vi.fn(),
    readMenu: vi.fn(),
    readPackage: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/server/shop', () => shop);

const FULL: ShopProblem = {
    code: ProblemCode.TooManyAttempts,
    values: { limit: 'product_options', waitSeconds: 60 },
};
const COLA = sampleDish('cola');
const PIZZA = sampleDish('pizza');
const PACKAGE = samplePackage({
    items: [{ dishId: 'pizza', id: 'item', pieces: 1, position: 0 }],
});
const MENU = {
    categories: [],
    dishes: [COLA, PIZZA],
    packages: [PACKAGE],
    terms: [],
};

beforeEach(() => {
    vi.resetAllMocks();
    shop.readMenu.mockResolvedValue(MENU);
    shop.readSettings.mockResolvedValue({
        messages: { stockAlertConfirm: false },
        ordering: {
            depositMode: DepositMode.Separate,
            maxItems: 100,
            maxPerDish: 20,
        },
    });
});

describe('the data of a window', () => {
    it('gives the dish with how deposit is shown', async () => {
        shop.readDish.mockResolvedValue({ dish: PIZZA, related: [] });
        expect(await readDishWindow('pizza')).toEqual({
            depositMode: DepositMode.Separate,
            dish: PIZZA,
            hasStockAlert: false,
        });
        expect(shop.readMenu).not.toHaveBeenCalled();
    });

    it('takes the menu when the limit is reached', async () => {
        shop.readDish.mockResolvedValue(FULL);
        shop.readPackage.mockResolvedValue(FULL);
        expect(await readDishWindow('cola')).toMatchObject({ dish: COLA });
        expect(await readPackageWindow('samen')).toEqual({
            dishes: [PIZZA],
            maxItems: 100,
            maxPerDish: 20,
            offered: PACKAGE,
        });
        expect(await readDishWindow('unknown')).toMatchObject({
            code: ProblemCode.NotFound,
        });
    });

    it('passes on another refusal', async () => {
        const busy = { code: ProblemCode.Busy, values: {} };
        shop.readDish.mockResolvedValue(busy);
        expect(await readDishWindow('cola')).toEqual(busy);
    });
});
