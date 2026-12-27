import type { ShopProblem } from '@minomarkt/shared/problems';
import { ActionInput } from '@minomarkt/shared/shapes/answers';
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
import * as z from 'zod';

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
    wish: CartWish,
});
export type SentWish = z.infer<typeof SentWish>;

export interface CartEvent {
    readonly after: CartView | null;
    readonly before: CartView | null;
    readonly problem: ShopProblem | null;
    readonly wish: CartWish;
}
