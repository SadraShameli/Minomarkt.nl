'use client';

import { usePathname } from 'next/navigation';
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

import { type CartSnapshot, CartStore } from './cart-store';
import { WishKind } from './cart-wishes';
import { measureCartEvent } from './measure-cart';
import { submitDishForm } from './server/cart-actions';
import { useWaitingLinks } from './waiting-link';

export interface Cart extends CartSnapshot {
    readonly store: CartStore;
}

const CartContext = createContext<Cart | null>(null);

function orderActionsOf({
    amounts,
    busyIds,
    count,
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
        changeDish: (change) =>
            store.change({ change, kind: WishKind.ChangeLine }, [
                change.lineId,
            ]),
        changePackage: (change) =>
            store.change({ change, kind: WishKind.ChangePackage }, [
                change.packageKey,
            ]),
        countOf: () => count,
        isBusy: (id) => busyIds.includes(id),
        setAmount: (dishId, amount) => store.wantDish(dishId, amount),
    };
}

export function CartProvider({ children }: { readonly children: ReactNode }) {
    const [store] = useState(() => new CartStore());
    const snapshot = useSyncExternalStore(
        store.watch,
        store.read,
        store.read,
    );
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
