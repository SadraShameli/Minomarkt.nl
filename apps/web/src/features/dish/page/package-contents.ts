import type {
    Category,
    Dish,
    Package,
} from '@minomarkt/shared/shapes/catalogue';
import { CategoryKind } from '@minomarkt/shared/values/catalogue';

import { DrawingName } from '~/components/drawings/names';

export interface PackedDish {
    readonly dish: Dish;
    readonly id: string;
    readonly isAvailable: boolean;
    readonly pieces: number;
}

export interface DrawnDishes {
    readonly drawing: DrawingName;
    readonly label: string;
}

interface DrawnKind {
    readonly drawing: DrawingName;
    readonly many: string;
    readonly one: string;
}

const KINDS = {
    ayran: { drawing: DrawingName.Ayran, many: 'ayran', one: 'ayran' },
    baklava: {
        drawing: DrawingName.DishBaklava,
        many: 'porties baklava',
        one: 'portie baklava',
    },
    burger: { drawing: DrawingName.Burger, many: 'burgers', one: 'burger' },
    cola: { drawing: DrawingName.Can, many: 'cola', one: 'cola' },
    dish: {
        drawing: DrawingName.DishPlatter,
        many: 'gerechten',
        one: 'gerecht',
    },
    drink: { drawing: DrawingName.Can, many: 'dranken', one: 'drank' },
    fries: { drawing: DrawingName.Fries, many: 'patat', one: 'patat' },
    kapsalon: {
        drawing: DrawingName.Kapsalon,
        many: 'kapsalons',
        one: 'kapsalon',
    },
    loadedFries: {
        drawing: DrawingName.Fries,
        many: 'patat oorlog',
        one: 'patat oorlog',
    },
    nuggets: {
        drawing: DrawingName.Nuggets,
        many: 'kipnuggets',
        one: 'kipnuggets',
    },
    pizza: { drawing: DrawingName.DishPizza, many: 'pizza’s', one: 'pizza' },
    platter: {
        drawing: DrawingName.DishPlatter,
        many: 'schotels',
        one: 'schotel',
    },
    salad: { drawing: DrawingName.Salad, many: 'salades', one: 'salade' },
    sandwich: {
        drawing: DrawingName.DishWrap,
        many: 'wraps of broodjes',
        one: 'wrap of broodje',
    },
    turkishPizza: {
        drawing: DrawingName.TurkishPizza,
        many: 'Turkse pizza’s',
        one: 'Turkse pizza',
    },
    wings: { drawing: DrawingName.Wings, many: 'wings', one: 'wings' },
    wrap: { drawing: DrawingName.DishWrap, many: 'wraps', one: 'wrap' },
} as const satisfies Readonly<Record<string, DrawnKind>>;

type KindName = keyof typeof KINDS;

const PIECES_IN_ADDRESS = /-(\d+)-st$/;
const PIECES_IN_TEXT = /^(\d+)\s/;
const SENTENCE_END = /(?<=[.!?])\s+/u;

function snackOf(address: string): KindName | null {
    if (address.startsWith('patat-oorlog')) {
        return 'loadedFries';
    }
    if (address.startsWith('patat')) {
        return 'fries';
    }
    if (address.includes('wings')) {
        return 'wings';
    }
    if (address.includes('nuggets')) {
        return 'nuggets';
    }
    return address.includes('burger') ? 'burger' : null;
}

function drinkOf(address: string): KindName {
    if (address.includes('ayran')) {
        return 'ayran';
    }
    return address.startsWith('coca-cola') ? 'cola' : 'drink';
}

function kindIn(kind: CategoryKind, address: string): KindName | null {
    switch (kind) {
        case CategoryKind.TurkishPizza: {
            return 'turkishPizza';
        }
        case CategoryKind.Pizza: {
            return 'pizza';
        }
        case CategoryKind.Kapsalon: {
            return address.startsWith('kapsalon') ? 'kapsalon' : null;
        }
        case CategoryKind.Platters: {
            return address.includes('schotel') ? 'platter' : null;
        }
        case CategoryKind.Salads: {
            return 'salad';
        }
        case CategoryKind.Wraps: {
            return address.startsWith('wrap') ? 'wrap' : 'sandwich';
        }
        case CategoryKind.Desserts: {
            return address.includes('baklava') ? 'baklava' : null;
        }
        case CategoryKind.Burgers: {
            return snackOf(address);
        }
        case CategoryKind.Drinks: {
            return drinkOf(address);
        }
        case CategoryKind.Calzone:
        case CategoryKind.Kumpir: {
            return null;
        }
    }
}

function kindOf(
    { address, categoryIds }: Dish,
    categories: readonly Pick<Category, 'id' | 'kind'>[],
): KindName | null {
    const known = categoryIds.flatMap(
        (categoryId) =>
            categories.find(({ id }) => id === categoryId)?.kind ?? [],
    );
    for (const category of known) {
        const kind = kindIn(category, address);
        if (kind !== null) {
            return kind;
        }
    }
    return known.length === 0 && categoryIds.length > 0 ? 'dish' : null;
}

function piecesIn({ address, text }: Dish, kind: KindName): number {
    const counted =
        PIECES_IN_ADDRESS.exec(address) ??
        (kind === 'nuggets' ? PIECES_IN_TEXT.exec(text) : null);
    return Math.max(1, Number(counted?.[1] ?? 1));
}

function labelOf(name: KindName, count: number): string {
    const { many, one } = KINDS[name];
    return name === 'nuggets' && count === 1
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
    const counts = new Map<KindName, number>();
    for (const { dish, pieces } of packed) {
        const kind = kindOf(dish, categories);
        if (kind !== null) {
            counts.set(
                kind,
                (counts.get(kind) ?? 0) + pieces * piecesIn(dish, kind),
            );
        }
    }
    return Array.from(counts, ([kind, count]) => ({
        drawing: KINDS[kind].drawing,
        label: labelOf(kind, count),
    }));
}

export function textAfterContents({
    description,
}: Pick<Package, 'description'>): string {
    return description.trim().split(SENTENCE_END).slice(1).join(' ');
}
