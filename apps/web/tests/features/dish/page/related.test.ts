import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import {
    CategoryKind,
    DishAvailability,
} from '@minomarkt/shared/values/catalogue';
import { sampleDish, samplePackage } from '@minomarkt/web/tests/sample-dish';
import { expect, it } from 'vitest';

import {
    dishesBesidePackage,
    relatedDishes,
} from '~/features/dish/page/related';

const CATEGORIES = [
    { id: 'pizza', kind: CategoryKind.Pizza },
    { id: 'drinks', kind: CategoryKind.Drinks },
    { id: 'salads', kind: CategoryKind.Salads },
    { id: 'desserts', kind: CategoryKind.Desserts },
    { id: 'shop', kind: null },
];

function inCategory(
    category: string,
    id: string,
    values: Partial<Dish> = {},
): Dish {
    return sampleDish(id, { categoryIds: [category], ...values });
}

const COMPANIONS = [
    inCategory('drinks', 'cola'),
    inCategory('drinks', 'water'),
    inCategory('salads', 'salad'),
    inCategory('desserts', 'cake'),
];

function namesFor(dish: Dish, dishes: readonly Dish[]): string[] {
    return relatedDishes(dish, { categories: CATEGORIES, dishes }).map(
        ({ id }) => id,
    );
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
    const loose = sampleDish('loose');
    expect(namesFor(loose, [loose, ...COMPANIONS])).toEqual([]);
});

it('puts drinks, salads and desserts in turn beside a package', () => {
    const offered = samplePackage({
        items: [
            { dishId: 'pizza', id: 'a', pieces: 1, position: 1 },
            { dishId: 'cola', id: 'b', pieces: 1, position: 2 },
        ],
    });
    const dishes = [
        inCategory('pizza', 'pizza'),
        inCategory('pizza', 'other'),
        ...COMPANIONS,
        inCategory('drinks', 'gone', {
            availability: DishAvailability.SoldOut,
        }),
        inCategory('drinks', 'hidden', { hiddenFromList: true }),
    ];
    expect(
        dishesBesidePackage(offered, { categories: CATEGORIES, dishes }).map(
            ({ id }) => id,
        ),
    ).toEqual(['water', 'salad', 'cake']);
});
