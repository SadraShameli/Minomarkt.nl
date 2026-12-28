import type { Id } from '@minomarkt/shared/shapes/basics';
import type { CartView } from '@minomarkt/shared/shapes/cart';
import { LONGEST_AMOUNT } from '@minomarkt/shared/values/lengths';

import type { CartWish } from './cart-wishes';
import { WishKind } from './wish-kind';

const NEW = 'new:';

export function newId(of: string): Id {
    return `${NEW}${of}`;
}

export function isNewId(id: Id): boolean {
    return id.startsWith(NEW);
}

export function isNewCart({ keptUntil }: Pick<CartView, 'keptUntil'>): boolean {
    return keptUntil === '';
}

export function amountIn(cart: CartView | null, dishId: Id): number {
    return (cart?.lines ?? [])
        .filter((line) => line.dishId === dishId)
        .reduce((sum, { pieces }) => sum + pieces, 0);
}

export function wholeAmount(amount: number, start: number): number {
    return Math.min(amount + start, LONGEST_AMOUNT);
}

export function planDish(
    dishId: Id,
    amount: number,
    cart: CartView | null,
): CartWish | null {
    const difference = amount - amountIn(cart, dishId);
    if (difference === 0) {
        return null;
    }
    const line = cart?.lines.findLast((one) => one.dishId === dishId);
    if (line === undefined) {
        return {
            kind: WishKind.AddDish,
            order: { choices: [], dishId, pieces: amount },
        };
    }
    const pieces = line.pieces + difference;
    return pieces > 0
        ? {
              change: { lineId: line.id, pieces },
              kind: WishKind.ChangeLine,
          }
        : { kind: WishKind.RemoveLine, lineId: line.id };
}

export function withRealIds(
    wish: CartWish,
    realId: (id: Id) => Id,
): CartWish {
    switch (wish.kind) {
        case WishKind.ChangeLine: {
            const lineId = realId(wish.change.lineId);
            return { ...wish, change: { ...wish.change, lineId } };
        }
        case WishKind.ChangePackage: {
            const packageKey = realId(wish.change.packageKey);
            return { ...wish, change: { ...wish.change, packageKey } };
        }
        case WishKind.RemoveLine: {
            return { ...wish, lineId: realId(wish.lineId) };
        }
        case WishKind.RemovePackage: {
            return { ...wish, packageKey: realId(wish.packageKey) };
        }
        default: {
            return wish;
        }
    }
}
