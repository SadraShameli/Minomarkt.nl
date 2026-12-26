'use client';

import type { ShopProblem } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartView,
    ChangeLineInput,
    ChangePackageInput,
    DishOrder,
    PackageOrder,
} from '@minomarkt/shared/shapes/cart';
import { createContext, useContext } from 'react';

export type DishChange = Pick<
    ChangeLineInput,
    'lineId' | 'pieces' | 'choices'
>;

export type PackageChange = Pick<
    ChangePackageInput,
    'packageKey' | 'pieces' | 'items'
>;

export type OrderAnswer = CartView | ShopProblem;

export const DirectOrderField = {
    DishId: 'dishId',
    Pieces: 'pieces',
} as const;

export interface OrderActions {
    readonly addDish: (order: DishOrder) => Promise<OrderAnswer>;
    readonly addDishWithoutScripts: (form: FormData) => Promise<void>;
    readonly changeDish: (change: DishChange) => Promise<OrderAnswer>;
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
