import { makeDish } from '@minomarkt/medusa/tests/workflows/menu/examples';
import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import { readExtras } from '~/workflows/cart-reading/read-extras';

function category(id: string, kind: CategoryKind): Category {
    return {
        id,
        address: id,
        name: id,
        shortName: id,
        kind,
        parentId: null,
        text: '',
        photo: null,
        position: 0,
        homePosition: null,
        hiddenPlaces: [],
        bestSoldDishIds: [],
        searchTitle: '',
        searchDescription: '',
        titleLanguages: [],
        updatedAt: '2027-01-02T09:00:00.000Z',
    };
}

const categories = [
    category('drinks', CategoryKind.Drinks),
    category('desserts', CategoryKind.Desserts),
    category('wraps', CategoryKind.Wraps),
];

function dish(
    id: string,
    categoryId: string,
    values: Partial<Dish> = {},
): Dish {
    return makeDish(id, {
        categoryIds: [categoryId],
        photo: { id, address: `/${id}.jpg`, alternativeText: '' },
        ...values,
    });
}

const cola = dish('coca-cola', 'drinks');
const colaZero = dish('coca-cola-zero', 'drinks');
const ayran = dish('ayran', 'drinks');
const water = dish('water', 'drinks');
const baklava = dish('baklava', 'desserts');
const cake = dish('cake', 'desserts');
const wrap = dish('wrap', 'wraps');
const fries = dish('fries', 'wraps');
const dishes = [cola, colaZero, ayran, water, baklava, cake, wrap, fries];

function extrasFor(inCart: readonly string[], menu = dishes): string[] {
    return readExtras(inCart, { categories, dishes: menu }).map(({ id }) => id);
}

describe('the extras of a cart', () => {
    it('are the linked dishes first, then one of each kind in turn', () => {
        const linked = dishes.map((one) =>
            one.id === 'wrap' ? { ...one, extraDishIds: ['fries'] } : one,
        );
        expect(extrasFor(['wrap'], linked)).toEqual([
            'fries',
            'coca-cola',
            'ayran',
            'water',
            'baklava',
            'cake',
            'coca-cola-zero',
        ]);
    });

    it('are drinks and desserts without a linked dish', () => {
        expect(extrasFor(['wrap'])).toEqual([
            'coca-cola',
            'ayran',
            'water',
            'baklava',
            'cake',
            'coca-cola-zero',
        ]);
    });

    it('keep the turns of all drinks when one is in the cart', () => {
        expect(extrasFor(['coca-cola'])).toEqual([
            'ayran',
            'water',
            'baklava',
            'cake',
            'coca-cola-zero',
        ]);
    });

    it('are only desserts when every drink is in the cart', () => {
        expect(
            extrasFor(['coca-cola', 'coca-cola-zero', 'ayran', 'water']),
        ).toEqual(['baklava', 'cake']);
    });

    it.each([
        ['hidden', { hiddenFromList: true }],
        ['without a photo', { photo: null }],
        ['sold out', { availability: DishAvailability.SoldOut }],
    ])('leave out a dish that is %s', (_name, values) => {
        const menu = [wrap, { ...cola, ...values }, baklava];
        expect(extrasFor(['wrap'], menu)).toEqual(['baklava']);
    });

    it('are at most twelve', () => {
        const drinks = Array.from({ length: 20 }, (_, place) =>
            dish(`water-${place}`, 'drinks'),
        );
        expect(extrasFor(['wrap'], [wrap, ...drinks])).toHaveLength(12);
    });

    it('are not there for an empty cart', () => {
        expect(extrasFor([])).toEqual([]);
    });
});
