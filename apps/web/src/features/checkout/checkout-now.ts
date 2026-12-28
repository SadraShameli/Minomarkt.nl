import { Moment } from '@minomarkt/shared/shapes/basics';
import { PickupForCart } from '@minomarkt/shared/shapes/checkout';
import * as z from 'zod';

import { ReadCart } from '~/features/cart/cart-shape';

export const CheckoutNow = z.object({
    cart: ReadCart,
    closed: z.object({ reopensAt: Moment.nullable() }).nullable(),
    pickup: PickupForCart.nullable(),
});
export type CheckoutNow = z.infer<typeof CheckoutNow>;
