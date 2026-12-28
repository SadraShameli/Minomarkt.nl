import type { Dish, Menu } from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { DrawingName } from '~/components/drawings/names';
import { DISH_KINDS } from '~/features/menu/dish-kinds';

const MOST_COUNTED = 8;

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
            .flatMap((kind) => DISH_KINDS[kind])
            .find(({ test }) => test.test(address))?.drawing ??
        DrawingName.DishPlatter
    );
}

export function mostDrawn(drawings: readonly DrawingName[]): DrawingName {
    const counts = new Map<DrawingName, number>();
    for (const drawing of drawings.slice(0, MOST_COUNTED)) {
        counts.set(drawing, (counts.get(drawing) ?? 0) + 1);
    }
    const [most] = [...counts].toSorted(([, one], [, other]) => other - one);
    return most?.[0] ?? DrawingName.Bag;
}
