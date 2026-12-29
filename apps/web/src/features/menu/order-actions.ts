'use client';

import type { Cents, Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartLine,
    CartView,
    ChangeLineInput,
    ChangePackageInput,
    DishOrder,
    PackageOrder,
} from '@minomarkt/shared/shapes/cart';
import type { DishCard, Package } from '@minomarkt/shared/shapes/catalogue';
import type { LineChoices } from '@minomarkt/shared/shapes/choices';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { createContext, useContext, useSyncExternalStore } from 'react';

export type DishChange = Pick<ChangeLineInput, 'lineId' | 'pieces' | 'choices'>;

type SeenLine = Pick<CartLine, 'choices' | 'pieceCents'>;

export interface SeenDish extends Pick<
    DishCard,
    | 'address'
    | 'depositCents'
    | 'googleId'
    | 'googleName'
    | 'hasChoices'
    | 'id'
    | 'localAddress'
    | 'name'
    | 'offer'
    | 'photo'
    | 'preorder'
    | 'priceCents'
    | 'unit'
> {
    readonly choices: LineChoices;
    readonly isPriceOfNow: boolean;
}

export interface SeenPackage extends Pick<
    Package,
    | 'address'
    | 'googleId'
    | 'googleName'
    | 'id'
    | 'localAddress'
    | 'name'
    | 'photo'
    | 'savingCents'
> {
    readonly dishes: readonly (SeenDish & {
        readonly itemId: Id;
        readonly pieces: number;
    })[];
    readonly hasChoices: boolean;
    readonly isPriceOfNow: boolean;
}

export type SeenAgain =
    | { readonly dish: SeenDish; readonly pieces: number }
    | { readonly offered: SeenPackage; readonly pieces: number };

export type SeenItem =
    | { readonly again: readonly SeenAgain[] }
    | { readonly dish: SeenDish }
    | { readonly line: SeenLine }
    | { readonly offered: SeenPackage };

export type PackageChange = Pick<
    ChangePackageInput,
    'packageKey' | 'pieces' | 'items'
>;

export type OrderAnswer = CartView | ShopProblem;

interface CartTotal {
    readonly cents: Cents | null;
    readonly isWaiting: boolean;
}

export interface OrderActions {
    readonly addDish: (
        order: DishOrder,
        seen: SeenDish,
    ) => Promise<OrderAnswer>;
    readonly addDishWithoutScripts: (form: FormData) => Promise<void>;
    readonly changeDish: (
        change: DishChange,
        seen: SeenLine,
    ) => Promise<OrderAnswer>;
    readonly addPackage: (
        order: PackageOrder,
        seen: Promise<SeenPackage> | SeenPackage,
    ) => Promise<OrderAnswer>;
    readonly changePackage: (
        change: PackageChange,
        seen: SeenPackage,
    ) => Promise<OrderAnswer>;
    readonly setAmount: (
        dish: SeenDish,
        amount: number,
    ) => Promise<OrderAnswer>;
    readonly amountOf: (dishId: Id) => number;
    readonly countOf: () => number;
    readonly totalOf: () => CartTotal;
    readonly piecesPerDish: () => ReadonlyMap<Id, number>;
    readonly isBusy: (dishOrPackageId: Id) => boolean;
}

export interface OrderActionsSource {
    readonly first: OrderActions;
    readonly read: () => OrderActions;
    readonly watch: (tell: () => void) => () => void;
}

export const OrderActionsContext = createContext<OrderActionsSource | null>(
    null,
);

export function useOrderActions(): OrderActions {
    const source = useContext(OrderActionsContext);

    if (source === null) {
        throw new Error('useOrderActions needs the provider of the cart.');
    }

    return useSyncExternalStore(source.watch, source.read, () => source.first);
}
