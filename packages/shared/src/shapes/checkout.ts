import * as z from 'zod';

import { ShopProblem } from '../problems.ts';
import { ActionInput } from './answers.ts';
import { Id, Moment } from './basics.ts';
import { CartAnswer, CartView, ReopenedCart } from './cart.ts';
import { OrderAgain, OrderView } from './order.ts';
import { ChosenTime, PickupDay } from './pickup.ts';

export const OrderPassState = z.discriminatedUnion('works', [
    z.object({ works: z.literal(true), until: Moment }),
    z.object({ works: z.literal(false) }),
]);
export type OrderPassState = z.infer<typeof OrderPassState>;

export const PickupForCart = z.object({
    days: z.array(PickupDay),
    held: ChosenTime.nullable(),
    start: ChosenTime.nullable(),
    problem: ShopProblem.nullable(),
});
export type PickupForCart = z.infer<typeof PickupForCart>;

export const CheckoutCart = z.object({
    cart: CartView,
    pickup: PickupForCart.nullable(),
});
export type CheckoutCart = z.infer<typeof CheckoutCart>;

export const ReopenCartInput = ActionInput.extend({
    cancelsOrder: z.boolean(),
    cartId: Id.nullable(),
});
export type ReopenCartInput = z.infer<typeof ReopenCartInput>;

export const ChangedOrder = z.union([ReopenedCart, OrderView]);
export type ChangedOrder = z.infer<typeof ChangedOrder>;

export const ReviewQuestion = z.object({ ask: z.boolean() });
export type ReviewQuestion = z.infer<typeof ReviewQuestion>;

export const OrderAgainInput = ActionInput.extend({
    cartId: Id.nullable(),
    fromLink: z.boolean(),
});
export type OrderAgainInput = z.infer<typeof OrderAgainInput>;

export const OrderedAgain = CartAnswer.extend({ again: OrderAgain });
export type OrderedAgain = z.infer<typeof OrderedAgain>;
