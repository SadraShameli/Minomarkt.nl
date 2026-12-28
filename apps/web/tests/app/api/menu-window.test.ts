import { ProblemCode } from '@minomarkt/shared/problems';
import { DepositMode } from '@minomarkt/shared/values/order';
import { sampleDish, samplePackage } from '@minomarkt/web/tests/sample-dish';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readDishWindow, readPackageWindow } from '~/app/api/menu/read-window';
import { WindowDish } from '~/features/dish/window-shapes';

const shop = vi.hoisted(() => ({
    readMenu: vi.fn(),
    readSettings: vi.fn(),
}));

vi.mock('~/server/shop', () => shop);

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
        expect(await readDishWindow('pizza')).toEqual({
            depositMode: DepositMode.Separate,
            dish: WindowDish.parse(PIZZA),
            hasStockAlert: false,
        });
    });

    it('holds nothing that no window shows', async () => {
        const text = JSON.stringify([
            await readDishWindow('pizza'),
            await readPackageWindow('samen'),
        ]);
        expect(text).toContain('choiceGroups');
        for (const name of ['salesRank', 'searchTitle', 'stock', 'vatClass']) {
            expect(text).not.toContain(`"${name}"`);
        }
    });

    it('gives a package with only its own dishes', async () => {
        expect(await readPackageWindow('samen')).toMatchObject({
            dishes: [{ id: 'pizza' }],
            maxItems: 100,
            maxPerDish: 20,
            offered: { id: 'samen', items: PACKAGE.items },
        });
    });

    it('does not know another address', async () => {
        const unknown = { code: ProblemCode.NotFound };
        expect(await readDishWindow('unknown')).toMatchObject(unknown);
        expect(await readPackageWindow('unknown')).toMatchObject(unknown);
    });

    it('passes on a refusal', async () => {
        const busy = { code: ProblemCode.Busy, values: {} };
        shop.readMenu.mockResolvedValue(busy);
        expect(await readDishWindow('cola')).toEqual(busy);
    });
});
