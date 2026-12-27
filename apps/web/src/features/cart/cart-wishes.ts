import type { ShopProblem } from '@minomarkt/shared/problems';
import type { ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import type {
    CartView,
    DishOrder,
    PackageOrder,
} from '@minomarkt/shared/shapes/cart';

import type { DishChange, PackageChange } from '~/features/menu';

import type { CartAnswer } from './cart-answer';
import {
    submitChangedLine,
    submitChangedPackage,
    submitCoupon,
    submitDish,
    submitOpenedOrder,
    submitPackage,
    submitPoints,
    submitRemovedCoupon,
    submitRemovedLine,
    submitRemovedPackage,
    submitRestoredLine,
    submitWelcome,
} from './server/cart-actions';

export const WishKind = {
    AddCoupon: 'add_coupon',
    AddDish: 'add_dish',
    AddPackage: 'add_package',
    ChangeLine: 'change_line',
    ChangePackage: 'change_package',
    OpenOrder: 'open_order',
    RememberWelcome: 'remember_welcome',
    RemoveCoupon: 'remove_coupon',
    RemoveLine: 'remove_line',
    RemovePackage: 'remove_package',
    Restore: 'restore',
    SetPoints: 'set_points',
} as const;

export type WishKind = (typeof WishKind)[keyof typeof WishKind];

export type CartWish =
    | { readonly code: string; readonly kind: typeof WishKind.AddCoupon }
    | { readonly code: string; readonly kind: typeof WishKind.RemoveCoupon }
    | { readonly kind: typeof WishKind.AddDish; readonly order: DishOrder }
    | {
          readonly kind: typeof WishKind.AddPackage;
          readonly order: PackageOrder;
      }
    | {
          readonly change: DishChange;
          readonly kind: typeof WishKind.ChangeLine;
      }
    | {
          readonly change: PackageChange;
          readonly kind: typeof WishKind.ChangePackage;
      }
    | { readonly kind: typeof WishKind.OpenOrder }
    | { readonly kind: typeof WishKind.RememberWelcome }
    | { readonly kind: typeof WishKind.RemoveLine; readonly lineId: Id }
    | {
          readonly kind: typeof WishKind.RemovePackage;
          readonly packageKey: Id;
      }
    | { readonly kind: typeof WishKind.Restore; readonly removedKey: Id }
    | { readonly kind: typeof WishKind.SetPoints; readonly points: number };

export interface CartEvent {
    readonly after: CartView | null;
    readonly before: CartView | null;
    readonly problem: ShopProblem | null;
    readonly wish: CartWish;
}

export interface SentWish {
    readonly cancelsOrder: boolean;
    readonly key: ActionKey;
}

export function submitWish(
    wish: CartWish,
    sent: SentWish,
): Promise<CartAnswer> {
    switch (wish.kind) {
        case WishKind.AddCoupon: {
            return submitCoupon({ code: wish.code, ...sent });
        }
        case WishKind.AddDish: {
            return submitDish({ ...wish.order, ...sent });
        }
        case WishKind.AddPackage: {
            return submitPackage({ ...wish.order, ...sent });
        }
        case WishKind.ChangeLine: {
            return submitChangedLine({ ...wish.change, ...sent });
        }
        case WishKind.ChangePackage: {
            return submitChangedPackage({ ...wish.change, ...sent });
        }
        case WishKind.OpenOrder: {
            return submitOpenedOrder(sent);
        }
        case WishKind.RememberWelcome: {
            return submitWelcome({ key: sent.key });
        }
        case WishKind.RemoveCoupon: {
            return submitRemovedCoupon({ code: wish.code, ...sent });
        }
        case WishKind.RemoveLine: {
            return submitRemovedLine({ ...sent, lineId: wish.lineId });
        }
        case WishKind.RemovePackage: {
            return submitRemovedPackage({
                ...sent,
                packageKey: wish.packageKey,
            });
        }
        case WishKind.Restore: {
            return submitRestoredLine({
                ...sent,
                removedKey: wish.removedKey,
            });
        }
        case WishKind.SetPoints: {
            return submitPoints({ ...sent, points: wish.points });
        }
    }
}
