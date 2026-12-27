import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { DepositMode } from '@minomarkt/shared/values/order';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    readDishWindow,
    readPackageWindow,
} from '~/app/api/menu/read-window';
import { WindowDish } from '~/features/dish/window-shapes';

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
            dish: WindowDish.parse(PIZZA),
            hasStockAlert: false,
        });
        expect(shop.readMenu).not.toHaveBeenCalled();
    });

    it('holds nothing that no window shows', async () => {
        shop.readDish.mockResolvedValue({ dish: PIZZA, related: [] });
        shop.readPackage.mockResolvedValue({
            dishes: [PIZZA],
            package: PACKAGE,
        });
        const text = JSON.stringify([
            await readDishWindow('pizza'),
            await readPackageWindow('samen'),
        ]);
        expect(text).toContain('choiceGroups');
        for (const name of ['salesRank', 'searchTitle', 'stock', 'vatClass']) {
            expect(text).not.toContain(`"${name}"`);
        }
    });

    it('takes the menu when the limit is reached', async () => {
        shop.readDish.mockResolvedValue(FULL);
        shop.readPackage.mockResolvedValue(FULL);
        expect(await readDishWindow('cola')).toMatchObject({
            dish: { id: 'cola' },
        });
        expect(await readPackageWindow('samen')).toMatchObject({
            dishes: [{ id: 'pizza' }],
            maxItems: 100,
            maxPerDish: 20,
            offered: { id: 'samen', items: PACKAGE.items },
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
