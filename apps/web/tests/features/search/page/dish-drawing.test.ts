import type { Menu } from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';
import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings';
import { drawingOfDish, mostDrawn } from '~/features/search/page/dish-drawing';

function categoryOf(
    kind: CategoryKind | null,
    id: string = kind ?? 'none',
): Menu['categories'][number] {
    return {
        address: `/categorie/${id}/`,
        id,
        kind,
        name: id,
    } as Menu['categories'][number];
}

const CATEGORIES = [
    categoryOf(null),
    ...Object.values(CategoryKind).map((kind) => categoryOf(kind)),
];

describe('the drawing of a dish', () => {
    it.each([
        ['pizza-test', [CategoryKind.Pizza], DrawingName.DishPizza],
        ['patat-test', [CategoryKind.Burgers], DrawingName.Fries],
        ['kipburger-test', [CategoryKind.Burgers], DrawingName.Burger],
        ['ayran-test', [CategoryKind.Drinks], DrawingName.Ayran],
        ['cola-test', [CategoryKind.Drinks], DrawingName.Can],
        ['patat-oorlog', [CategoryKind.Burgers], DrawingName.Fries],
        ['kipwings-6-st', [CategoryKind.Burgers], DrawingName.Wings],
        ['kipnuggets', [CategoryKind.Burgers], DrawingName.Nuggets],
        ['kaassouffle', [CategoryKind.Burgers], DrawingName.DishPlatter],
        ['wrap-kip', [CategoryKind.Wraps], DrawingName.DishWrap],
        ['broodje-kip', [CategoryKind.Wraps], DrawingName.DishWrap],
        ['lahmacun', [CategoryKind.TurkishPizza], DrawingName.TurkishPizza],
        ['kapsalon-kip', [CategoryKind.Kapsalon], DrawingName.Kapsalon],
        ['dubbele-kapsalon', [CategoryKind.Kapsalon], DrawingName.DishPlatter],
        ['kipschotel', [CategoryKind.Platters], DrawingName.DishPlatter],
        ['salade-kip', [CategoryKind.Salads], DrawingName.Salad],
        ['baklava-4-st', [CategoryKind.Desserts], DrawingName.DishBaklava],
        ['calzone-test', [CategoryKind.Calzone], DrawingName.Calzone],
        ['kumpir-test', [CategoryKind.Kumpir], DrawingName.Kumpir],
    ])('of %s follows its category', (address, categoryIds, drawing) => {
        expect(drawingOfDish({ address, categoryIds }, CATEGORIES)).toBe(
            drawing,
        );
    });

    it('takes a calzone before the pizza it also is', () => {
        expect(
            drawingOfDish(
                {
                    address: 'calzone-test',
                    categoryIds: [CategoryKind.Pizza, CategoryKind.Calzone],
                },
                CATEGORIES,
            ),
        ).toBe(DrawingName.Calzone);
    });

    it.each([
        ['a category without a kind', ['none']],
        ['a dish that no rule knows', [CategoryKind.Desserts]],
        ['no category', []],
    ])('is a platter for %s', (_, categoryIds) => {
        expect(
            drawingOfDish({ address: 'iets-test', categoryIds }, CATEGORIES),
        ).toBe(DrawingName.DishPlatter);
    });
});

describe('the drawing in the magnifier', () => {
    it('is the one that is found most', () => {
        expect(
            mostDrawn([
                DrawingName.Salad,
                DrawingName.Burger,
                DrawingName.Burger,
            ]),
        ).toBe(DrawingName.Burger);
    });

    it('is the first one when two are found as often', () => {
        expect(mostDrawn([DrawingName.Salad, DrawingName.Burger])).toBe(
            DrawingName.Salad,
        );
    });

    it('counts only the first eight', () => {
        expect(
            mostDrawn([
                ...Array.from({ length: 5 }, () => DrawingName.Salad),
                ...Array.from({ length: 9 }, () => DrawingName.Burger),
            ]),
        ).toBe(DrawingName.Salad);
    });

    it('is a bag when no dish is found', () => {
        expect(mostDrawn([])).toBe(DrawingName.Bag);
    });
});
