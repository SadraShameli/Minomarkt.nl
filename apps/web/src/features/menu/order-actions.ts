'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartLine,
    CartView,
    ChangeLineInput,
    ChangePackageInput,
    DishOrder,
    PackageOrder,
} from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { createContext, useContext } from 'react';

export type DishChange = Pick<ChangeLineInput, 'lineId' | 'pieces' | 'choices'>;

export type SeenLine = Pick<CartLine, 'choices' | 'pieceCents'>;

export type PackageChange = Pick<
    ChangePackageInput,
    'packageKey' | 'pieces' | 'items'
>;

export type OrderAnswer = CartView | ShopProblem;

export interface OrderActions {
    readonly addDish: (order: DishOrder) => Promise<OrderAnswer>;
    readonly addDishWithoutScripts: (form: FormData) => Promise<void>;
    readonly changeDish: (
        change: DishChange,
        seen: SeenLine,
    ) => Promise<OrderAnswer>;
    readonly addPackage: (order: PackageOrder) => Promise<OrderAnswer>;
    readonly changePackage: (change: PackageChange) => Promise<OrderAnswer>;
    readonly setAmount: (dishId: Id, amount: number) => Promise<OrderAnswer>;
    readonly amountOf: (dishId: Id) => number;
    readonly countOf: () => number;
    readonly piecesPerDish: () => ReadonlyMap<Id, number>;
    readonly isBusy: (dishOrPackageId: Id) => boolean;
}

export const OrderActionsContext = createContext<OrderActions | null>(null);

export function useOrderActions(): OrderActions {
    const actions = useContext(OrderActionsContext);

    if (actions === null) {
        throw new Error('useOrderActions needs the provider of the cart.');
    }

    return actions;
}
