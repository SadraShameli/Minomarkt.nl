import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { MeasuredItem } from '@minomarkt/shared/shapes/measuring';

import {
    type AddedPieces,
    cartItems,
    measureAddToCart,
    measureCouponApplied,
    measureCouponRejected,
    measureOrderedAgain,
    measureRemoveFromCart,
    measureViewCart,
} from '~/features/measuring';
import { isPrivateAddress } from '~/features/measuring/private-address';

import type { CartEvent, CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

const MEASURED_CHANGES: ReadonlySet<WishKind> = new Set([
    WishKind.AddDish,
    WishKind.AddPackage,
    WishKind.ChangeLine,
    WishKind.ChangePackage,
    WishKind.RemoveLine,
    WishKind.RemovePackage,
    WishKind.Restore,
]);

function isDiscount(wish: CartWish): boolean {
    return (
        wish.kind === WishKind.AddCoupon ||
        (wish.kind === WishKind.SetPoints && wish.points > 0)
    );
}

function itemsById(cart: CartView | null): Map<string, MeasuredItem> {
    const items = new Map<string, MeasuredItem>();
    for (const item of cart === null ? [] : cartItems(cart)) {
        const quantity = items.get(item.googleId)?.quantity ?? 0;
        items.set(item.googleId, {
            ...item,
            quantity: quantity + item.quantity,
        });
    }
    return items;
}

function increase(
    from: ReadonlyMap<string, MeasuredItem>,
    to: ReadonlyMap<string, MeasuredItem>,
): MeasuredItem[] {
    return [...to.values()]
        .map((item) => ({
            ...item,
            quantity: item.quantity - (from.get(item.googleId)?.quantity ?? 0),
        }))
        .filter(({ quantity }) => quantity > 0);
}

let addedAgain: readonly AddedPieces[] = [];

function measureAddedAgain(cart: CartView): void {
    if (!isPrivateAddress(window.location.href)) {
        measureOrderedAgain(cart, addedAgain);
        addedAgain = [];
    }
}

export function measureCartEvent({
    after,
    before,
    problem,
    told,
    wish,
}: CartEvent): void {
    if (told && after) {
        addedAgain = told.added;
        measureAddedAgain(after);
        return;
    }
    if (isDiscount(wish)) {
        const measure =
            problem === null ? measureCouponApplied : measureCouponRejected;
        measure();
        return;
    }
    if (problem !== null || !MEASURED_CHANGES.has(wish.kind)) {
        return;
    }
    const former = itemsById(before);
    const present = itemsById(after);
    measureAddToCart(increase(former, present));
    measureRemoveFromCart(increase(present, former));
}

export function measureCartPage(cart: CartView): void {
    measureViewCart(cart);
    measureAddedAgain(cart);
}
