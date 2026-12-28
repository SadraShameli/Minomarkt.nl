import { centsForPieces, priceOfPiece } from '@minomarkt/money';
import {
    hasSameAnswers,
    isSameOrderedDish,
} from '@minomarkt/shared/choices/same-dish';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartLine,
    CartPackage,
    CartView,
    PackageOrder,
} from '@minomarkt/shared/shapes/cart';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import { DepositMode } from '@minomarkt/shared/values/order';

import type { SeenDish, SeenPackage } from '~/features/menu';

import { type CartPress, PressKind } from './cart-press';
import type { CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

const NEW = 'new:';
const MOST_PIECES = 99;

export function newId(of: string): Id {
    return `${NEW}${of}`;
}

export function isNewId(id: Id): boolean {
    return id.startsWith(NEW);
}

export function isNewCart({ keptUntil }: Pick<CartView, 'keptUntil'>): boolean {
    return keptUntil === '';
}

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

export interface AddedId {
    readonly hasStood: boolean;
    readonly realId: Id;
    readonly shownId: Id;
}

function answersIn(answers: ChoiceAnswers) {
    return answers.flatMap(({ choiceIds, groupId }) =>
        choiceIds.map((choiceId) => ({ choiceId, groupId })),
    );
}

function isOrdered(
    { lines, packageId }: CartPackage,
    { items, packageId: orderedId }: PackageOrder,
): boolean {
    return (
        packageId === orderedId &&
        items.every(({ choices, itemId }) =>
            lines.some(
                (line) =>
                    line.itemId === itemId &&
                    hasSameAnswers(line.choices, answersIn(choices)),
            ),
        )
    );
}

function realIdOf(wish: CartWish, { lines, packages }: CartView): Id | null {
    switch (wish.kind) {
        case WishKind.AddDish: {
            const { choices, dishId } = wish.order;
            const ordered = { choices: answersIn(choices), dishId };
            const line =
                lines.findLast((one) => isSameOrderedDish(one, ordered)) ??
                lines.findLast((one) => one.dishId === dishId);
            return line?.id ?? null;
        }
        case WishKind.AddPackage: {
            const { order } = wish;
            const copy =
                packages.findLast((one) => isOrdered(one, order)) ??
                packages.findLast((one) => one.packageId === order.packageId);
            return copy?.key ?? null;
        }
        default: {
            return null;
        }
    }
}

export function addedIds(
    presses: readonly CartPress[],
    wish: CartWish,
    before: CartView | null,
    after: CartView,
): AddedId[] {
    const realId = realIdOf(wish, after);
    if (realId === null) {
        return [];
    }
    const hasStood =
        before !== null &&
        [
            ...before.lines.map(({ id }) => id),
            ...before.packages.map(({ key }) => key),
        ].includes(realId);
    return presses.flatMap((press) => {
        switch (press.kind) {
            case PressKind.Amount: {
                return [];
            }
            case PressKind.DishAmount: {
                return [{ hasStood, realId, shownId: newId(press.dishId) }];
            }
            case PressKind.Wish: {
                return [{ hasStood, realId, shownId: newId(press.key) }];
            }
        }
    });
}
