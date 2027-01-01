import { ProblemCode } from '@minomarkt/shared/problems';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';
import { sampleDish } from '@minomarkt/web/tests/sample-dish';
import type * as React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    readDishDrawings,
    readFavourites,
    readSearchCategories,
    readSearchData,
} from '~/features/search/search-data';

const { readMenu, readPage, readPageLinks } = vi.hoisted(() => ({
    readMenu: vi.fn(),
    readPage: vi.fn(),
    readPageLinks: vi.fn(),
}));

vi.mock('react', async (load) => ({
    ...(await load<typeof React>()),
    cache: (read: unknown) => read,
}));
vi.mock('~/server/content/page-links', () => ({ readPageLinks }));
vi.mock('~/server/content/pages', () => ({ readPage }));
vi.mock('~/server/shop', () => ({ readMenu }));
vi.mock('~/features/search/server/search-algolia', () => ({
    readListAtAlgolia: async () => null,
}));

const PHOTO = { address: '/foto.webp', alternativeText: '', id: '1' };

function dish(id: string, values: Partial<Dish> = {}): Dish {
    return sampleDish(id, {
        categoryIds: ['pizzas'],
        photo: PHOTO,
        priceCents: 950,
        ...values,
    });
}

function category(id: string, kind: CategoryKind, name = id) {
    return { address: id, id, kind, name };
}

beforeEach(() => {
    readMenu.mockResolvedValue({
        categories: [
            category('pizzas', CategoryKind.Pizza),
            category('kleine-pizzas', CategoryKind.Pizza),
            category('dranken', CategoryKind.Drinks, 'Dranken'),
        ],
        dishes: [
            dish('salami', { priceFrom: true }),
            dish('kaas', { categoryIds: ['kleine-pizzas'] }),
            dish('cola', { categoryIds: ['dranken'], photo: null }),
            dish('op', { availability: DishAvailability.SoldOut }),
        ],
        packages: [
            {
                id: 'feest',
                dishesCents: 4500,
                photo: null,
                priceCents: 4500,
                requiredCents: 0,
                squarePhoto: PHOTO,
            },
        ],
        terms: [],
    });
    readPage.mockResolvedValue({
        blocks: [
            {
                blockType: 'home',
                dishes: ['kaas', 'op', 'cola', 'gone', 'salami'],
            },
        ],
        needsPassword: false,
    });
    readPageLinks.mockResolvedValue({ order: null });
});

describe('what the fields need', () => {
    it('are the favourites of the home page that can be shown', async () => {
        const favourites = await readFavourites();
        expect(favourites.map(({ id }) => id)).toEqual(['kaas', 'salami']);
    });

    it('are the prices of the shop', async () => {
        const { prices } = await readSearchData();
        expect(prices.salami).toEqual({
            from: 'vanaf',
            text: '€9,50',
            wasCents: undefined,
        });
        expect(prices.feest).toEqual({ text: '€45,00' });
    });

    it('is the drawing of every dish, also of one that is not listed', async () => {
        await expect(readDishDrawings()).resolves.toEqual({
            cola: expect.any(String) as unknown,
            kaas: expect.any(String) as unknown,
            op: expect.any(String) as unknown,
            salami: expect.any(String) as unknown,
        });
    });

    it('is nothing but an empty list when the shop is away', async () => {
        readMenu.mockResolvedValue({ code: ProblemCode.Busy, values: {} });
        await expect(readSearchData()).resolves.toEqual({
            favourites: [],
            list: null,
            prices: {},
        });
        await expect(readDishDrawings()).resolves.toEqual({});
    });
});

it('gives all categories with their number, and packages last', async () => {
    const cards = await readSearchCategories();
    expect(cards.map(({ count, name }) => `${name}: ${count}`)).toEqual([
        'Pizza’s: 3 gerechten',
        'Dranken: 1 drank',
        'Pakketten: 1 pakket',
    ]);
    expect(cards.at(-1)).toMatchObject({
        photo: PHOTO,
        url: '/pakketten/',
    });
});
