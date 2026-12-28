import { Id } from '@minomarkt/shared/shapes/basics';
import { OwnAllergens } from '@minomarkt/shared/shapes/own-dishes';
import * as z from 'zod';

export const VisitorAnswer = z.object({
    allergens: OwnAllergens.nullable(),
    customerId: Id.nullable(),
    savedDishIds: z.array(Id).nullable(),
});
export type VisitorAnswer = z.infer<typeof VisitorAnswer>;

export const OrderingAnswer = z.object({ isAllowed: z.boolean() });
export type OrderingAnswer = z.infer<typeof OrderingAnswer>;
