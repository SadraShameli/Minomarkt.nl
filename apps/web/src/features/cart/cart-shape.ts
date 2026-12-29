import { CartView } from '@minomarkt/shared/shapes/cart';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import * as z from 'zod';

export const ReadCart = z.object({
    kept: z.object({ cart: CartView, keptUntil: z.number() }).nullable(),
    problem: ShopProblem.nullable(),
});
export type ReadCart = z.infer<typeof ReadCart>;
