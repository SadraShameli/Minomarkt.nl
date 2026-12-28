import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import { amountIn, wholeAmount } from './cart-plan';
import {
    type CartPress,
    idsOfPress,
    latestPresses,
    PressKind,
} from './cart-press';
import type { ReadCart } from './cart-shape';
import type {
    ProvisionalCart,
    provisionalCart,
    ProvisionalFacts,
} from './provisional-cart';
import { WishKind } from './wish-kind';

export const OrderChoice = {
    Cancel: 'cancel',
    Pay: 'pay',
    Stay: 'stay',
} as const;

export type OrderChoice = (typeof OrderChoice)[keyof typeof OrderChoice];

export interface AskedOrder {
    readonly address: string;
    readonly choose: (choice: OrderChoice) => void;
}

export interface CartSnapshot {
    readonly amounts: ReadonlyMap<Id, number>;
    readonly askedOrder: AskedOrder | null;
    readonly busyIds: readonly Id[];
    readonly cart: CartView | null;
    readonly count: number;
    readonly hasFailed: boolean;
    readonly isChanging: boolean;
    readonly isKnown: boolean;
    readonly isReading: boolean;
    readonly isWaiting: boolean;
    readonly orderAddress: string | null;
    readonly shown: CartView | null;
    readonly shownKeys: ReadonlyMap<Id, Id>;
    readonly waitsForGoods: boolean;
    readonly waitsForTotal: boolean;
    readonly waitsForVat: boolean;
}

export interface CartFacts extends ProvisionalFacts {
    readonly askedOrder: AskedOrder | null;
    readonly cookieCount: number;
    readonly hasFailed: boolean;
    readonly isReading: boolean;
    readonly isUnknown: boolean;
    readonly presses: readonly CartPress[];
    readonly read: ReadCart | undefined;
    readonly shownKeys: ReadonlyMap<Id, Id>;
    readonly workOut: typeof provisionalCart | null;
}

export const NOTHING_KNOWN: CartSnapshot = {
    amounts: new Map(),
    askedOrder: null,
    busyIds: [],
    cart: null,
    count: 0,
    hasFailed: false,
    isChanging: false,
    isKnown: false,
    isReading: false,
    isWaiting: false,
    orderAddress: null,
    shown: null,
    shownKeys: new Map(),
    waitsForGoods: false,
    waitsForTotal: false,
    waitsForVat: false,
};

function orderAddressIn(read: ReadCart | undefined): string | null {
    const problem = read?.problem;
    return problem && 'address' in problem.values
        ? problem.values.address
        : null;
}

function addedBy(
    press: CartPress,
    cart: CartView | null,
    starts: CartFacts['starts'],
): number {
    switch (press.kind) {
        case PressKind.Amount: {
            return 0;
        }
        case PressKind.DishAmount: {
            const { amount, dishId } = press;
            return (
                wholeAmount(amount, starts.get(dishId) ?? 0) -
                amountIn(cart, dishId)
            );
        }
        case PressKind.Wish: {
            const { wish } = press;
            return wish.kind === WishKind.AddDish ||
                wish.kind === WishKind.AddPackage
                ? wish.order.pieces
                : 0;
        }
    }
}

function workedOut(
    cart: CartView | null,
    presses: readonly CartPress[],
    facts: CartFacts,
): ProvisionalCart {
    if (facts.workOut !== null && presses.length > 0) {
        return facts.workOut(cart, presses, facts);
    }
    return {
        addedPieces: presses.reduce(
            (sum, press) => sum + addedBy(press, cart, facts.starts),
            0,
        ),
        cart,
        knowsGoods: presses.length === 0,
        knowsTotal: false,
        knowsVat: false,
    };
}

export function cartState(facts: CartFacts): CartSnapshot {
    const { cookieCount, isReading, isUnknown, presses, read } = facts;
    const cart = read?.kept?.cart ?? null;
    const isHidden = isUnknown && cart === null;
    const latest = latestPresses(presses);
    const {
        addedPieces,
        cart: after,
        knowsGoods,
        knowsTotal,
        knowsVat,
    } = workedOut(cart, latest, facts);
    const amounts = new Map<Id, number>();
    for (const { dishId } of after?.lines ?? []) {
        amounts.set(dishId, amountIn(after, dishId));
    }
    for (const press of latest) {
        if (press.kind === PressKind.DishAmount) {
            const { amount, dishId } = press;
            amounts.set(
                dishId,
                wholeAmount(amount, facts.starts.get(dishId) ?? 0),
            );
        }
    }
    const isChanging = presses.length > 0;
    const isWaiting = isChanging || isReading;
    return {
        amounts,
        askedOrder: facts.askedOrder,
        busyIds: presses.flatMap(idsOfPress),
        cart,
        count: Math.max(
            0,
            addedPieces + (isUnknown ? cookieCount : (cart?.count ?? 0)),
        ),
        hasFailed: facts.hasFailed,
        isChanging,
        isKnown: read !== undefined,
        isReading,
        isWaiting,
        orderAddress: orderAddressIn(read),
        shown: isHidden ? null : after,
        shownKeys: facts.shownKeys,
        waitsForGoods: !knowsGoods,
        waitsForTotal: isWaiting && !knowsTotal,
        waitsForVat: isWaiting && !knowsVat,
    };
}
