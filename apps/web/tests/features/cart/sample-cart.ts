import type { CartLine, CartPackage } from '@minomarkt/shared/shapes/cart';
import { DishUnit } from '@minomarkt/shared/values/catalogue';

import type { SeenDish, SeenPackage } from '~/features/menu';

export function sampleLine(
    id: string,
    changes: Partial<CartLine> = {},
): CartLine {
    return {
        address: 'kapsalon',
        choices: [],
        depositCents: 0,
        dishId: 'kapsalon',
        googleId: '11',
        id,
        maximumPieces: 20,
        name: 'Kapsalon',
        photo: null,
        pieceCents: 1000,
        pieces: 1,
        position: 0,
        problems: [],
        totalCents: 1000 * (changes.pieces ?? 1),
        hasChoices: false,
        preorder: null,
        unit: DishUnit.Piece,
        wasPieceCents: null,
        ...changes,
    };
}

export function samplePackageLine(
    id: string,
    changes: Partial<CartLine> = {},
): CartPackage['lines'][number] {
    return { ...sampleLine(id, changes), itemId: `item-${id}` };
}

export function samplePackage(
    key: string,
    lineIds: readonly string[],
    changes: Partial<CartPackage> = {},
): CartPackage {
    return {
        address: 'samen',
        dishesCents: 3000,
        googleId: '21',
        hasChoices: false,
        key,
        lines: lineIds.map((id) => samplePackageLine(id)),
        maximumPieces: 5,
        name: 'Samen',
        packageId: 'samen',
        photo: null,
        pieces: 1,
        position: 0,
        problems: [],
        savingCents: 300,
        totalCents: 2700,
        ...changes,
    };
}

export function sampleSeenDish(
    id: string,
    changes: Partial<SeenDish> = {},
): SeenDish {
    return {
        address: id,
        choices: [],
        depositCents: 0,
        googleId: '11',
        hasChoices: false,
        id,
        isPriceOfNow: true,
        name: id,
        offer: null,
        photo: null,
        preorder: null,
        priceCents: 1000,
        unit: DishUnit.Piece,
        ...changes,
    };
}

export function sampleSeenPackage(
    id: string,
    changes: Partial<SeenPackage> = {},
): SeenPackage {
    return {
        address: id,
        dishes: [
            { ...sampleSeenDish('kapsalon'), itemId: 'item-one', pieces: 1 },
            { ...sampleSeenDish('ayran'), itemId: 'item-two', pieces: 2 },
        ],
        googleId: '21',
        hasChoices: false,
        id,
        isPriceOfNow: true,
        name: id,
        photo: null,
        savingCents: 300,
        ...changes,
    };
}
