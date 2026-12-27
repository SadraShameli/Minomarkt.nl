import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { DrawingName } from '~/components/drawings/names';

const MOST_COUNTED = 8;

type Rule = readonly [test: RegExp, drawing: DrawingName];

const RULES: Readonly<Record<CategoryKind, readonly Rule[]>> = {
    [CategoryKind.TurkishPizza]: [[/./, DrawingName.TurkishPizza]],
    [CategoryKind.Pizza]: [[/./, DrawingName.DishPizza]],
    [CategoryKind.Kapsalon]: [[/^kapsalon/, DrawingName.Kapsalon]],
    [CategoryKind.Platters]: [[/schotel/, DrawingName.DishPlatter]],
    [CategoryKind.Salads]: [[/./, DrawingName.Salad]],
    [CategoryKind.Wraps]: [[/./, DrawingName.DishWrap]],
    [CategoryKind.Desserts]: [[/baklava/, DrawingName.DishBaklava]],
    [CategoryKind.Burgers]: [
        [/^patat/, DrawingName.Fries],
        [/wings/, DrawingName.Wings],
        [/nuggets/, DrawingName.Nuggets],
        [/burger/, DrawingName.Burger],
    ],
    [CategoryKind.Drinks]: [
        [/ayran/, DrawingName.Ayran],
        [/./, DrawingName.Can],
    ],
    [CategoryKind.Calzone]: [[/./, DrawingName.Calzone]],
    [CategoryKind.Kumpir]: [[/./, DrawingName.Kumpir]],
};

const FIRST_KINDS: readonly CategoryKind[] = [
    CategoryKind.Calzone,
    CategoryKind.Kumpir,
];

export function drawingOfDish(
    { address, categoryIds }: Pick<Dish, 'address' | 'categoryIds'>,
    categories: Menu['categories'],
): DrawingName {
    const kinds = categories.flatMap(({ id, kind }) =>
        kind !== null && categoryIds.includes(id) ? [kind] : [],
    );
    const ordered = [
        ...FIRST_KINDS.filter((kind) => kinds.includes(kind)),
        ...kinds,
    ];
    return (
        ordered
            .flatMap((kind) => RULES[kind])
            .find(([test]) => test.test(address))?.[1] ??
        DrawingName.DishPlatter
    );
}

export function mostDrawn(drawings: readonly DrawingName[]): DrawingName {
    const counts = new Map<DrawingName, number>();
    for (const drawing of drawings.slice(0, MOST_COUNTED)) {
        counts.set(drawing, (counts.get(drawing) ?? 0) + 1);
    }
    const [most] = [...counts].toSorted(
        ([, one], [, other]) => other - one,
    );
    return most?.[0] ?? DrawingName.Bag;
}
