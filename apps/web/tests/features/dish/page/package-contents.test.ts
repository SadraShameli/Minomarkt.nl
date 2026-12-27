import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import { sampleDish, samplePackage } from '@minomarkt/web/tests/sample-dish';
import { translatorIn } from '@minomarkt/web/tests/translator-in';
import { describe, expect, it } from 'vitest';

import {
    drawnDishes,
    packedDishes,
    textAfterContents,
} from '~/features/dish/page/package-contents';

const CATEGORIES = [
    ...Object.values(CategoryKind).map((kind) => ({ id: kind, kind })),
    { id: 'other', kind: null },
];

const KINDS = translatorIn('nl', 'dish.kinds');

function drawn(
    address: string,
    category: string,
    pieces = 1,
    text = '',
): string[] {
    const dish = sampleDish(address, { categoryIds: [category], text });
    return drawnDishes(
        [{ dish, id: 'item', isAvailable: true, pieces }],
        CATEGORIES,
    ).map(
        ({ count, drawing, word }) => `${drawing}: ${KINDS(word, { count })}`,
    );
}

describe('the drawings of a package', () => {
    it.each([
        ['pizza-test', CategoryKind.Pizza, 2, 'dish-pizza: 2 pizza’s'],
        ['kapsalon-kip', CategoryKind.Kapsalon, 1, 'kapsalon: 1 kapsalon'],
        ['kipburger', CategoryKind.Burgers, 3, 'burger: 3 burgers'],
        ['patat-oorlog', CategoryKind.Burgers, 1, 'fries: 1 patat oorlog'],
        ['patat-groot', CategoryKind.Burgers, 2, 'fries: 2 patat'],
        ['kipwings-6-st', CategoryKind.Burgers, 2, 'wings: 12 wings'],
        ['coca-cola', CategoryKind.Drinks, 4, 'can: 4 cola'],
        ['ayran', CategoryKind.Drinks, 1, 'ayran: 1 ayran'],
        ['fanta', CategoryKind.Drinks, 2, 'can: 2 dranken'],
        ['wrap-kip', CategoryKind.Wraps, 1, 'dish-wrap: 1 wrap'],
        [
            'broodje-kip',
            CategoryKind.Wraps,
            2,
            'dish-wrap: 2 wraps of broodjes',
        ],
        ['iets-anders', 'other', 2, 'dish-platter: 2 gerechten'],
        [
            'lahmacun',
            CategoryKind.TurkishPizza,
            2,
            'turkish-pizza: 2 Turkse pizza’s',
        ],
        ['kipschotel', CategoryKind.Platters, 1, 'dish-platter: 1 schotel'],
        ['salade-kip', CategoryKind.Salads, 2, 'salad: 2 salades'],
        [
            'baklava-4-st',
            CategoryKind.Desserts,
            1,
            'dish-baklava: 4 porties baklava',
        ],
    ])('draws %s', (address, category, pieces, expected) => {
        expect(drawn(address, category, pieces)).toEqual([expected]);
    });

    it('counts the nuggets that the text names', () => {
        expect(
            drawn('kipnuggets', CategoryKind.Burgers, 2, '6 stuks met saus'),
        ).toEqual(['nuggets: 12 kipnuggets']);
        expect(drawn('kipnuggets', CategoryKind.Burgers)).toEqual([
            'nuggets: kipnuggets',
        ]);
    });

    it.each([
        ['calzone', CategoryKind.Calzone],
        ['kumpir-kip', CategoryKind.Kumpir],
        ['kaassouffle', CategoryKind.Burgers],
        ['dubbele-kapsalon', CategoryKind.Kapsalon],
        ['rijst', CategoryKind.Platters],
        ['ijsje', CategoryKind.Desserts],
    ])('leaves out %s, which has no drawing', (address, category) => {
        expect(drawn(address, category)).toEqual([]);
    });

    it('counts a calzone that is also a pizza as a pizza', () => {
        const dish = sampleDish('calzone', {
            categoryIds: [CategoryKind.Calzone, CategoryKind.Pizza],
        });
        expect(
            drawnDishes(
                [{ dish, id: 'item', isAvailable: true, pieces: 1 }],
                CATEGORIES,
            ),
        ).toEqual([
            { count: 1, drawing: 'dish-pizza', pieces: 1, word: 'pizza' },
        ]);
    });

    it('adds up dishes of one kind', () => {
        const pizza = (id: string) => ({
            dish: sampleDish(id, { categoryIds: [CategoryKind.Pizza] }),
            id,
            isAvailable: true,
            pieces: 1,
        });
        expect(drawnDishes([pizza('one'), pizza('two')], CATEGORIES)).toEqual([
            { count: 2, drawing: 'dish-pizza', pieces: 2, word: 'pizza' },
        ]);
    });
});

describe('the contents of a package', () => {
    it('keeps the order and knows what is off', () => {
        const offered = samplePackage({
            items: [
                { dishId: 'cola', id: 'b', pieces: 2, position: 2 },
                { dishId: 'pizza', id: 'a', pieces: 1, position: 1 },
                { dishId: 'gone', id: 'c', pieces: 1, position: 3 },
            ],
            unavailableDishIds: ['cola'],
        });
        const packed = packedDishes(offered, [
            sampleDish('cola'),
            sampleDish('pizza'),
        ]);
        expect(
            packed.map(({ dish, isAvailable }) => [dish.id, isAvailable]),
        ).toEqual([
            ['pizza', true],
            ['cola', false],
        ]);
    });

    it('leaves out the first sentence, which names the dishes', () => {
        expect(
            textAfterContents({
                description: 'Twee pizza’s. Voor thuis! Lekker.',
            }),
        ).toBe('Voor thuis! Lekker.');
        expect(textAfterContents({ description: '' })).toBe('');
    });
});
