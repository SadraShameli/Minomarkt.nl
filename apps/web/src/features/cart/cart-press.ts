import type { Id } from '@minomarkt/shared/shapes/basics';

import type { SeenItem } from '~/features/menu';

import type { CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

export const PressKind = {
    Amount: 'amount',
    DishAmount: 'dish_amount',
    Wish: 'wish',
} as const;

export type PressKind = (typeof PressKind)[keyof typeof PressKind];

export interface WishPress {
    readonly ids: readonly Id[];
    readonly key: string;
    readonly kind: typeof PressKind.Wish;
    readonly seen: SeenItem | null;
    readonly wish: CartWish;
}

export interface AmountPress {
    readonly id: Id;
    readonly key: string;
    readonly kind: typeof PressKind.Amount;
    readonly pieces: number;
}

export interface DishAmountPress {
    readonly amount: number;
    readonly dishId: Id;
    readonly key: string;
    readonly kind: typeof PressKind.DishAmount;
    readonly seen: SeenItem | null;
}

export type CartPress = AmountPress | DishAmountPress | WishPress;

export function nameOfWish(wish: CartWish): string {
    switch (wish.kind) {
        case WishKind.AddDish: {
            return `${wish.kind}:${wish.order.dishId}`;
        }
        case WishKind.RemoveLine: {
            return wish.lineId;
        }
        case WishKind.RemovePackage: {
            return wish.packageKey;
        }
        default: {
            return wish.kind;
        }
    }
}

export function nameOfPress(press: CartPress): string {
    switch (press.kind) {
        case PressKind.Amount: {
            return press.id;
        }
        case PressKind.DishAmount: {
            return press.dishId;
        }
        case PressKind.Wish: {
            return nameOfWish(press.wish);
        }
    }
}

export function idsOfPress(press: CartPress): readonly Id[] {
    switch (press.kind) {
        case PressKind.Amount: {
            return [press.id];
        }
        case PressKind.DishAmount: {
            return [press.dishId];
        }
        case PressKind.Wish: {
            return press.ids;
        }
    }
}

export function latestPresses(presses: readonly CartPress[]): CartPress[] {
    return presses.filter(
        (press, place) =>
            press.kind === PressKind.Wish ||
            !presses
                .slice(place + 1)
                .some(
                    (later) =>
                        later.kind === press.kind &&
                        nameOfPress(later) === nameOfPress(press),
                ),
    );
}

export function isCartPress(value: unknown): value is CartPress {
    return (
        typeof value === 'object' &&
        value !== null &&
        'key' in value &&
        'kind' in value &&
        Object.values<unknown>(PressKind).includes(value.kind)
    );
}
