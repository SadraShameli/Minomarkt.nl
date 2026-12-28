import { ProblemCode } from '@minomarkt/shared/problems';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import { DishAvailability } from '@minomarkt/shared/values/catalogue';
import {
    sampleChoice,
    sampleDish,
    sampleGroup,
    samplePackage,
} from '@minomarkt/web/tests/sample-dish';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readAgainItems } from '~/features/order-again/server/again-items';

const shop = vi.hoisted(() => ({
    readItemsNow: vi.fn(),
    readMenu: vi.fn(),
    readOrder: vi.fn(),
}));

vi.mock('~/server/shop', () => shop);

const ORDER = { key: null, number: '1042' };
const SAUCE = sampleGroup('sauce', [
    sampleChoice('garlic', { priceCents: 50 }),
]);
const KAPSALON = sampleDish('kapsalon', {
    choiceGroups: [SAUCE],
    priceCents: 900,
});
const AYRAN = sampleDish('ayran', { priceCents: 200 });
const PARTY = samplePackage({
    id: 'party',
    items: [{ dishId: 'ayran', id: 'one', pieces: 2, position: 0 }],
});

function line(dishId: string | null, changes: object = {}) {
    return { choices: [], dishId, package: null, pieces: 1, ...changes };
}

const WITH_GARLIC = {
    choices: [
        {
            choiceId: 'garlic',
            groupId: 'sauce',
            groupTitle: 'Saus',
            label: 'Knoflook',
            priceCents: 10,
        },
    ],
};

function nowOf(dish: Dish, changes: object = {}) {
    return { ...dish, ...changes };
}

function ordered(...lines: object[]): void {
    shop.readOrder.mockResolvedValue({ lines });
}

beforeEach(() => {
    vi.resetAllMocks();
    shop.readMenu.mockResolvedValue({
        dishes: [KAPSALON, AYRAN],
        packages: [PARTY],
    });
    shop.readItemsNow.mockResolvedValue({
        dishes: [nowOf(KAPSALON, { priceCents: 950 }), AYRAN],
        packages: [PARTY],
    });
});

describe('an order again', () => {
    it('has the prices of now, not those of the order', async () => {
        ordered(line('kapsalon', { ...WITH_GARLIC, pieces: 2 }));
        expect(await readAgainItems(ORDER)).toMatchObject([
            {
                dish: {
                    choices: [{ choiceId: 'garlic', priceCents: 50 }],
                    isPriceOfNow: true,
                    priceCents: 950,
                },
                pieces: 2,
            },
        ]);
    });

    it('leaves out what is gone, sold out or changed', async () => {
        shop.readItemsNow.mockResolvedValue({
            dishes: [
                KAPSALON,
                nowOf(AYRAN, { availability: DishAvailability.SoldOut }),
            ],
            packages: [],
        });
        ordered(
            line(null),
            line('gone'),
            line('ayran'),
            line('kapsalon'),
            line('kapsalon', { ...WITH_GARLIC, pieces: 0 }),
        );
        expect(await readAgainItems(ORDER)).toEqual([]);
    });

    it('keeps a package whole, or gives its dishes apart', async () => {
        const copy = { itemId: 'one', key: 'copy', packageId: 'party' };
        ordered(line('ayran', { package: copy, pieces: 2 }));
        expect(await readAgainItems(ORDER)).toMatchObject([
            { offered: { dishes: [{ id: 'ayran', pieces: 2 }], id: 'party' } },
        ]);
        ordered(line('ayran', { package: copy, pieces: 1 }));
        expect(await readAgainItems(ORDER)).toMatchObject([
            { dish: { id: 'ayran' }, pieces: 1 },
        ]);
    });

    it('gives nothing of an order that is not shown', async () => {
        const refusal = { code: ProblemCode.NotFound, values: {} };
        shop.readOrder.mockResolvedValue(refusal);
        expect(await readAgainItems(ORDER)).toEqual(refusal);
        expect(shop.readItemsNow).not.toHaveBeenCalled();
    });
});
