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

import type { SeenItem, SeenPackage } from '~/features/menu';

import { newId } from './cart-plan';
import { type CartPress, PressKind } from './cart-press';
import type { CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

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
        return presses.flatMap((press) =>
            idsAgain(press, seenOf, before, after),
        );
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
