import type { CartLine, CartPackage } from '@minomarkt/shared/shapes/cart';
import { DishUnit } from '@minomarkt/shared/values/catalogue';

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
