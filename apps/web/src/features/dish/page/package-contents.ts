import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';

import { DrawingName } from '~/components/drawings/names';
import { DISH_KINDS, type DishKind } from '~/features/menu/dish-kinds';

export interface PackedDish {
    readonly dish: Dish;
    readonly id: string;
    readonly isAvailable: boolean;
    readonly pieces: number;
}

export interface DrawnDishes {
    readonly drawing: DrawingName;
    readonly label: string;
    readonly pieces: number;
}

interface CountedKind extends DishKind {
    readonly words: NonNullable<DishKind['words']>;
}

const UNKNOWN_DISH: CountedKind = {
    drawing: DrawingName.DishPlatter,
    test: /./,
    words: { many: 'gerechten', one: 'gerecht' },
};

const PIECES_IN_ADDRESS = /-(\d+)-st$/;
const PIECES_IN_TEXT = /^(\d+)\s/;
const SENTENCE_END = /(?<=[.!?])\s+/u;

function isCounted(kind: DishKind): kind is CountedKind {
    return kind.words !== null;
}

function kindOf(
    { address, categoryIds }: Dish,
    categories: readonly Pick<Category, 'id' | 'kind'>[],
): CountedKind | null {
    const known = categoryIds.flatMap(
        (categoryId) =>
            categories.find(({ id }) => id === categoryId)?.kind ?? [],
    );
    if (known.length === 0) {
        return categoryIds.length > 0 ? UNKNOWN_DISH : null;
    }
    return (
        known
            .flatMap((kind) => DISH_KINDS[kind])
            .filter(isCounted)
            .find(({ test }) => test.test(address)) ?? null
    );
}

function piecesIn({ address, text }: Dish, { drawing }: CountedKind): number {
    const counted =
        PIECES_IN_ADDRESS.exec(address) ??
        (drawing === DrawingName.Nuggets ? PIECES_IN_TEXT.exec(text) : null);
    return Math.max(1, Number(counted?.[1] ?? 1));
}

function labelOf({ drawing, words }: CountedKind, count: number): string {
    const { many, one } = words;
    return drawing === DrawingName.Nuggets && count === 1
        ? one
        : `${count} ${count === 1 ? one : many}`;
}

export function packedDishes(
    { items, unavailableDishIds }: Package,
    dishes: readonly Dish[],
): PackedDish[] {
    return items
        .toSorted((one, other) => one.position - other.position)
        .flatMap(({ dishId, id, pieces }) => {
            const dish = dishes.find((known) => known.id === dishId);
            const isAvailable = !unavailableDishIds.includes(dishId);
            return dish ? [{ dish, id, isAvailable, pieces }] : [];
        });
}

export function drawnDishes(
    packed: readonly PackedDish[],
    categories: readonly Pick<Category, 'id' | 'kind'>[],
): DrawnDishes[] {
    const counts = new Map<CountedKind, { count: number; pieces: number }>();
    for (const { dish, pieces } of packed) {
        const kind = kindOf(dish, categories);
        if (kind !== null) {
            const before = counts.get(kind) ?? { count: 0, pieces: 0 };
            counts.set(kind, {
                count: before.count + pieces * piecesIn(dish, kind),
                pieces: before.pieces + pieces,
            });
        }
    }
    return Array.from(counts, ([kind, { count, pieces }]) => ({
        drawing: kind.drawing,
        label: labelOf(kind, count),
        pieces,
    }));
}

export function textAfterContents({
    description,
}: Pick<Package, 'description'>): string {
    return description.trim().split(SENTENCE_END).slice(1).join(' ');
}
