import {
    hasSameAnswers,
    isSameOrderedDish,
} from '@minomarkt/shared/choices/same-dish';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartPackage,
    CartView,
    PackageOrder,
} from '@minomarkt/shared/shapes/cart';
import type { ChoiceAnswers } from '@minomarkt/shared/shapes/choices';
import { LONGEST_AMOUNT } from '@minomarkt/shared/values/lengths';

import type { SeenItem, SeenPackage } from '~/features/menu';

import { type CartPress, PressKind } from './cart-press';
import type { CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

const NEW = 'new:';

export function newId(of: string): Id {
    return `${NEW}${of}`;
}

export function isNewId(id: Id): boolean {
    return id.startsWith(NEW);
}

export function isNewCart({ keptUntil }: Pick<CartView, 'keptUntil'>): boolean {
    return keptUntil === '';
}

export function amountIn(cart: CartView | null, dishId: Id): number {
    return (cart?.lines ?? [])
        .filter((line) => line.dishId === dishId)
        .reduce((sum, { pieces }) => sum + pieces, 0);
}

export function wholeAmount(amount: number, start: number): number {
    return Math.min(amount + start, LONGEST_AMOUNT);
}

export function planDish(
    dishId: Id,
    amount: number,
    cart: CartView | null,
): CartWish | null {
    const difference = amount - amountIn(cart, dishId);
    if (difference === 0) {
        return null;
    }
    const line = cart?.lines.findLast((one) => one.dishId === dishId);
    if (line === undefined) {
        return {
            kind: WishKind.AddDish,
            order: { choices: [], dishId, pieces: amount },
        };
    }
    const pieces = line.pieces + difference;
    return pieces > 0
        ? {
              change: { lineId: line.id, pieces },
              kind: WishKind.ChangeLine,
          }
        : { kind: WishKind.RemoveLine, lineId: line.id };
}

export function withRealIds(
    wish: CartWish,
    realId: (id: Id) => Id,
): CartWish {
    switch (wish.kind) {
        case WishKind.ChangeLine: {
            const lineId = realId(wish.change.lineId);
            return { ...wish, change: { ...wish.change, lineId } };
        }
        case WishKind.ChangePackage: {
            const packageKey = realId(wish.change.packageKey);
            return { ...wish, change: { ...wish.change, packageKey } };
        }
        case WishKind.RemoveLine: {
            return { ...wish, lineId: realId(wish.lineId) };
        }
        case WishKind.RemovePackage: {
            return { ...wish, packageKey: realId(wish.packageKey) };
        }
        default: {
            return wish;
        }
    }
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

function stoodIn(cart: CartView | null, id: Id): boolean {
    return (
        cart !== null &&
        [
            ...cart.lines.map((line) => line.id),
            ...cart.packages.map(({ key }) => key),
        ].includes(id)
    );
}

function hasSameDishes(
    { lines, packageId }: CartPackage,
    { dishes, id }: SeenPackage,
): boolean {
    return (
        packageId === id &&
        dishes.every(({ choices, itemId }) =>
            lines.some(
                (line) =>
                    line.itemId === itemId &&
                    hasSameAnswers(line.choices, choices),
            ),
        )
    );
}

function idsAgain(
    press: CartPress,
    seenOf: (press: CartPress) => SeenItem | null,
    before: CartView | null,
    { lines, packages }: CartView,
): AddedId[] {
    const seen = seenOf(press);
    return seen && 'again' in seen
        ? seen.again.flatMap((item, place) => {
              const realId =
                  'dish' in item
                      ? lines.find((line) =>
                            isSameOrderedDish(line, {
                                choices: item.dish.choices,
                                dishId: item.dish.id,
                            }),
                        )?.id
                      : packages.find((copy) =>
                            hasSameDishes(copy, item.offered),
                        )?.key;
              return realId === undefined
                  ? []
                  : [
                        {
                            hasStood: stoodIn(before, realId),
                            realId,
                            shownId: newId(`${press.key}:${place}`),
                        },
                    ];
          })
        : [];
}

export function addedIds(
    presses: readonly CartPress[],
    wish: CartWish,
    before: CartView | null,
    after: CartView,
    seenOf: (press: CartPress) => SeenItem | null = () => null,
): AddedId[] {
    if (wish.kind === WishKind.OrderAgain) {
        return presses.flatMap((press) => idsAgain(press, seenOf, before, after));
    }
    const realId = realIdOf(wish, after);
    if (realId === null) {
        return [];
    }
    const hasStood = stoodIn(before, realId);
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
