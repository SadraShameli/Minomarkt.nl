import type { Category, Dish } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';
import { expect, it } from 'vitest';

import { relatedDishes } from '~/workflows/menu/read-dish';

import { makeDish } from './examples';

function makeCategory(kind: CategoryKind | null, id: string): Category {
    return {
        id,
        parentId: null,
        address: id,
        name: id,
        shortName: id,
        kind,
        text: '',
        photo: null,
        position: 0,
        homePosition: null,
        hiddenPlaces: [],
        bestSoldDishIds: [],
        searchTitle: '',
        searchDescription: '',
        titleLanguages: [],
        updatedAt: '2027-01-04T09:00:00.000Z',
    };
}

const CATEGORIES = [
    makeCategory(CategoryKind.Pizza, 'pizza'),
    makeCategory(CategoryKind.Drinks, 'drinks'),
    makeCategory(CategoryKind.Salads, 'salads'),
    makeCategory(CategoryKind.Desserts, 'desserts'),
    makeCategory(null, 'shop'),
];

function inCategory(
    category: string,
    id: string,
    values: Partial<Dish> = {},
): Dish {
    return makeDish(id, { categoryIds: [category], ...values });
}

const COMPANIONS = [
    inCategory('drinks', 'cola'),
    inCategory('drinks', 'water'),
    inCategory('salads', 'salad'),
    inCategory('desserts', 'cake'),
];

function namesFor(dish: Dish, dishes: readonly Dish[]): string[] {
    return relatedDishes(dish, dishes, CATEGORIES).map(({ id }) => id);
}

it('goes round the same kind and then takes the others in turn', () => {
    const second = inCategory('pizza', 'second');
    const dishes = [
        inCategory('pizza', 'first'),
        second,
        inCategory('pizza', 'third'),
        ...COMPANIONS,
    ];
    expect(namesFor(second, dishes)).toEqual([
        'third',
        'first',
        'cola',
        'salad',
        'cake',
        'water',
    ]);
});

it('never gives more than six', () => {
    const dishes = Array.from({ length: 9 }, (_, index) =>
        inCategory('pizza', `pizza-${index}`),
    );
    const [first] = dishes;
    expect(first && namesFor(first, dishes)).toHaveLength(6);
});

it('leaves out what is hidden or cannot be ordered', () => {
    const dish = inCategory('pizza', 'dish');
    const dishes = [
        dish,
        inCategory('pizza', 'hidden', { hiddenFromList: true }),
        inCategory('pizza', 'off', {
            availability: DishAvailability.SoldOut,
        }),
        inCategory('pizza', 'good'),
    ];
    expect(namesFor(dish, dishes)).toEqual(['good']);
});

it('offers only drinks with a dessert and nothing with a drink', () => {
    const cake = inCategory('desserts', 'cake');
    const cola = inCategory('drinks', 'cola');
    const dishes = [cake, cola, inCategory('salads', 'salad')];
    expect(namesFor(cake, dishes)).toEqual(['cola']);
    expect(namesFor(cola, dishes)).toEqual([]);
});

it('gives nothing for a dish without a kind', () => {
    const soap = inCategory('shop', 'soap');
    expect(namesFor(soap, [soap, ...COMPANIONS])).toEqual([]);
    const loose = makeDish('loose');
    expect(namesFor(loose, [loose, ...COMPANIONS])).toEqual([]);
});
