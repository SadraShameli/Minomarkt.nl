'use client';

import type { Id } from '@minomarkt/shared/shapes/basics';
import type { DepositMode } from '@minomarkt/shared/values/order';
import { useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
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
import { folders, routes } from '~/lib/routes';

import { CartClient } from './cart-client';
import { type CartSnapshot, NOTHING_KNOWN } from './cart-state';
import { measureCartEvent } from './measure-cart';
import { submitDishForm } from './server/cart-actions';
import { UnpaidOrderPlace } from './unpaid-order-place';
import { useWaitingLinks } from './waiting-link';
import { WishKind } from './wish-kind';

export interface Cart extends CartSnapshot {
    readonly cartClient: CartClient;
}

const PAGES_WITH_CART: ReadonlySet<string> = new Set([
    folders.cart,
    folders.checkout,
    routes.cart,
    routes.checkout.index,
]);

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
    cartClient,
    count,
    shown,
}: Cart): OrderActions {
    return {
        addDish: (order, dish) =>
            cartClient.change(
                { kind: WishKind.AddDish, order },
                [order.dishId],
                { dish },
            ),
        addDishWithoutScripts: submitDishForm,
        addPackage: (order, offered) =>
            cartClient.change(
                { kind: WishKind.AddPackage, order },
                [order.packageId],
                offered instanceof Promise
                    ? offered.then((seen) => ({ offered: seen }))
                    : { offered },
            ),
        amountOf: (dishId) => amounts.get(dishId) ?? 0,
        changeDish: (change, line) =>
            cartClient.change(
                { change, kind: WishKind.ChangeLine },
                [change.lineId],
                { line },
            ),
        changePackage: (change, offered) =>
            cartClient.change(
                { change, kind: WishKind.ChangePackage },
                [change.packageKey],
                { offered },
            ),
        countOf: () => count,
        isBusy: (id) => busyIds.includes(id),
        piecesPerDish: () => piecesPerDish(amounts, shown),
        setAmount: (dish, amount) =>
            cartClient.wantDish(dish.id, amount, { dish }),
    };
}

function readNothing(): CartSnapshot {
    return NOTHING_KNOWN;
}

export function CartProvider({
    children,
    depositMode,
}: {
    readonly children: ReactNode;
    readonly depositMode: DepositMode | null;
}) {
    const locale = useLocale();
    const queries = useQueryClient();
    const [cartClient] = useState(
        () => new CartClient(queries, locale, depositMode),
    );
    const snapshot = useSyncExternalStore(
        cartClient.watch,
        cartClient.read,
        readNothing,
    );
    const cart: Cart = { ...snapshot, cartClient };
    const page = usePathname();

    useWaitingLinks(cartClient);
    useLayoutEffect(() => cartClient.start(), [cartClient]);
    useEffect(() => cartClient.listen(measureCartEvent), [cartClient]);
    useLayoutEffect(() => {
        if (PAGES_WITH_CART.has(page)) {
            cartClient.awaitPage();
        } else {
            cartClient.followCookie();
        }
    }, [cartClient, page]);

    return (
        <CartContext value={cart}>
            <OrderActionsContext value={orderActionsOf(cart)}>
                {children}
                <UnpaidOrderPlace asked={cart.askedOrder} />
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
