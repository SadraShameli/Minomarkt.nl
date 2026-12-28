import { centsForPieces, priceOfPiece } from '@minomarkt/money';
import { hasSameAnswers } from '@minomarkt/shared/choices/same-dish';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartLine,
    CartPackage,
    CartView,
} from '@minomarkt/shared/shapes/cart';
import { DepositMode } from '@minomarkt/shared/values/order';

import type { SeenDish, SeenPackage } from '~/features/menu';

const MOST_PIECES = 99;

export function nextPosition({
    lines,
    packages,
    removed,
}: Pick<CartView, 'lines' | 'packages' | 'removed'>): number {
    return (
        Math.max(
            -1,
            ...[
                ...lines,
                ...packages,
                ...packages.flatMap((copy) => copy.lines),
                ...removed,
            ].map(({ position }) => position),
        ) + 1
    );
}

export function lineOf(
    seen: SeenDish,
    pieces: number,
    {
        depositMode,
        id,
        position,
    }: {
        readonly depositMode: DepositMode | null;
        readonly id: Id;
        readonly position: number;
    },
): CartLine | null {
    const { choices, offer, priceCents } = seen;
    const dishCents = offer?.priceCents ?? priceCents;
    if (dishCents === null) {
        return null;
    }
    const pieceCents = priceOfPiece({ choices, dishCents });
    const wasCents = offer?.wasCents ?? null;
    return {
        address: seen.address,
        choices,
        depositCents:
            depositMode === DepositMode.Off
                ? 0
                : centsForPieces(seen.depositCents, 1, pieces),
        dishId: seen.id,
        googleId: seen.googleId,
        googleName: seen.googleName,
        hasChoices: seen.hasChoices,
        id,
        localAddress: seen.localAddress,
        maximumPieces: MOST_PIECES,
        name: seen.name,
        photo: seen.photo,
        pieceCents,
        pieces,
        position,
        preorder: seen.preorder,
        problems: [],
        totalCents: centsForPieces(pieceCents, 1, pieces),
        unit: seen.unit,
        wasPieceCents:
            wasCents === null
                ? null
                : priceOfPiece({ choices, dishCents: wasCents }),
    };
}

export function packageOf(
    seen: SeenPackage,
    pieces: number,
    place: {
        readonly depositMode: DepositMode | null;
        readonly id: Id;
        readonly position: number;
    },
): CartPackage | null {
    const { depositMode, id: key, position } = place;
    const lines = seen.dishes.flatMap((dish, index) => {
        const line = lineOf(dish, dish.pieces * pieces, {
            depositMode,
            id: `${key}:${dish.itemId}`,
            position: position + index,
        });
        return line === null
            ? []
            : [{ ...line, itemId: dish.itemId, maximumPieces: line.pieces }];
    });
    if (lines.length < seen.dishes.length || lines.length === 0) {
        return null;
    }
    const dishesCents = lines.reduce(
        (sum, { totalCents }) => sum + totalCents,
        0,
    );
    const savingCents = centsForPieces(seen.savingCents, 1, pieces);
    return {
        address: seen.address,
        dishesCents,
        googleId: seen.googleId,
        googleName: seen.googleName,
        hasChoices: seen.hasChoices,
        key,
        lines,
        localAddress: seen.localAddress,
        maximumPieces: MOST_PIECES,
        name: seen.name,
        packageId: seen.id,
        photo: seen.photo,
        pieces,
        position,
        problems: [],
        savingCents,
        totalCents: dishesCents - savingCents,
    };
}

export function isSamePackage(one: CartPackage, other: CartPackage): boolean {
    return (
        one.packageId === other.packageId &&
        one.lines.length === other.lines.length &&
        one.lines.every((line) => {
            const same = other.lines.find(
                ({ itemId }) => itemId === line.itemId,
            );
            return (
                same !== undefined && hasSameAnswers(line.choices, same.choices)
            );
        })
    );
}
