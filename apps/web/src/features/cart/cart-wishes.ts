import { ActionInput, ActionKey, Id } from '@minomarkt/shared/shapes/basics';
import {
    AddCouponInput,
    type CartView,
    ChangeLineInput,
    ChangePackageInput,
    DishOrder,
    PackageOrder,
    RemoveCouponInput,
    RemoveLineInput,
    RemovePackageInput,
    RestoreLineInput,
    SetPointsInput,
} from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import * as z from 'zod';

import type { ToldAgain } from './cart-answer';
import { WishKind } from './wish-kind';

export const CartWish = z.discriminatedUnion('kind', [
    AddCouponInput.pick({ code: true }).extend({
        kind: z.literal(WishKind.AddCoupon),
    }),
    z.object({ kind: z.literal(WishKind.AddDish), order: DishOrder }),
    z.object({ kind: z.literal(WishKind.AddPackage), order: PackageOrder }),
    z.object({
        change: ChangeLineInput.pick({
            choices: true,
            lineId: true,
            pieces: true,
        }),
        kind: z.literal(WishKind.ChangeLine),
    }),
    z.object({
        change: ChangePackageInput.pick({
            items: true,
            packageKey: true,
            pieces: true,
        }),
        kind: z.literal(WishKind.ChangePackage),
    }),
    z.object({ kind: z.literal(WishKind.OpenOrder) }),
    z.object({
        fromLink: z.boolean(),
        key: ActionKey,
        kind: z.literal(WishKind.OrderAgain),
        order: z.object({
            key: z.string().min(1).max(200).nullable(),
            number: z.string().min(1).max(50),
        }),
    }),
    z.object({ kind: z.literal(WishKind.RememberWelcome) }),
    RemoveCouponInput.pick({ code: true }).extend({
        kind: z.literal(WishKind.RemoveCoupon),
    }),
    RemoveLineInput.pick({ lineId: true }).extend({
        kind: z.literal(WishKind.RemoveLine),
    }),
    RemovePackageInput.pick({ packageKey: true }).extend({
        kind: z.literal(WishKind.RemovePackage),
    }),
    RestoreLineInput.pick({ removedKey: true }).extend({
        kind: z.literal(WishKind.Restore),
    }),
    SetPointsInput.pick({ points: true }).extend({
        kind: z.literal(WishKind.SetPoints),
    }),
]);
export type CartWish = z.infer<typeof CartWish>;

export const SentWish = ActionInput.extend({
    cancelsOrder: z.boolean(),
    owner: Id.nullable(),
    wish: CartWish,
});
export type SentWish = z.infer<typeof SentWish>;

export interface CartEvent {
    readonly after: CartView | null;
    readonly before: CartView | null;
    readonly problem: ShopProblem | null;
    readonly told?: ToldAgain | undefined;
    readonly wish: CartWish;
}
