'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import {
    createContext,
    type ReactNode,
    useContext,
    useEffect,
    useLayoutEffect,
    useState,
    useSyncExternalStore,
} from 'react';

import { type OrderActions, OrderActionsContext } from '~/features/menu';
import { usePathname } from '~/lib/i18n/navigation';

import { type CartSnapshot, CartStore } from './cart-store';
import { WishKind } from './cart-wishes';
import { measureCartEvent } from './measure-cart';
import { submitDishForm } from './server/cart-actions';
import { UnpaidOrderQuestion } from './unpaid-order-question';
import { useWaitingLinks } from './waiting-link';

export interface Cart extends CartSnapshot {
    readonly store: CartStore;
}

const CartContext = createContext<Cart | null>(null);

function piecesPerDish(
    amounts: Cart['amounts'],
    cart: Cart['cart'],
): ReadonlyMap<Id, number> {
    const pieces = new Map(amounts);
    for (const { lines } of cart?.packages ?? []) {
        for (const line of lines) {
            pieces.set(
                line.dishId,
                (pieces.get(line.dishId) ?? 0) + line.pieces,
            );
        }
    }
    return pieces;
}

function orderActionsOf({
    amounts,
    busyIds,
    count,
    shown,
    store,
}: Cart): OrderActions {
    return {
        addDish: (order) =>
            store.change({ kind: WishKind.AddDish, order }, [order.dishId]),
        addDishWithoutScripts: submitDishForm,
        addPackage: (order) =>
            store.change({ kind: WishKind.AddPackage, order }, [
                order.packageId,
            ]),
        amountOf: (dishId) => amounts.get(dishId) ?? 0,
        changeDish: (change, seen) =>
            store.change(
                { change, kind: WishKind.ChangeLine },
                [change.lineId],
                seen,
            ),
        changePackage: (change) =>
            store.change({ change, kind: WishKind.ChangePackage }, [
                change.packageKey,
            ]),
        countOf: () => count,
        isBusy: (id) => busyIds.includes(id),
        piecesPerDish: () => piecesPerDish(amounts, shown),
        setAmount: (dishId, amount) => store.wantDish(dishId, amount),
    };
}

export function CartProvider({ children }: { readonly children: ReactNode }) {
    const [store] = useState(() => new CartStore());
    const snapshot = useSyncExternalStore(store.watch, store.read, store.read);
    const cart: Cart = { ...snapshot, store };
    const page = usePathname();

    useWaitingLinks(store);
    useLayoutEffect(() => store.start(), [store]);
    useEffect(() => store.listen(measureCartEvent), [store]);
    useEffect(() => {
        store.followCookie();
    }, [page, store]);

    return (
        <CartContext value={cart}>
            <OrderActionsContext value={orderActionsOf(cart)}>
                {children}
                <UnpaidOrderQuestion asked={cart.askedOrder} />
            </OrderActionsContext>
        </CartContext>
    );
}

export function useCart(): Cart {
    const cart = useContext(CartContext);

    if (cart === null) {
        throw new Error('useCart needs CartProvider around the page.');
    }

    return cart;
}
