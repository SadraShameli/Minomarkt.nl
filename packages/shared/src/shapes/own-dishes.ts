import * as z from 'zod';

import { Id, LONGEST_EMAIL } from './basics.ts';
import { Term } from './choices.ts';

const count = z.int().nonnegative();
const email = z.string().trim().max(LONGEST_EMAIL).pipe(z.email());

export const AllergenConsent = {
    None: 'none',
    Given: 'given',
    ToAsk: 'to_ask',
} as const;
export type AllergenConsent =
    (typeof AllergenConsent)[keyof typeof AllergenConsent];

export const SavedDishes = z.object({ dishIds: z.array(Id) });
export type SavedDishes = z.infer<typeof SavedDishes>;

export const SaveDishInput = z.object({
    dishId: Id,
    saved: z.boolean(),
    position: count.nullable(),
});
export type SaveDishInput = z.infer<typeof SaveDishInput>;

export const OwnAllergens = z.object({
    allergens: z.array(Term),
    consent: z.enum(AllergenConsent),
});
export type OwnAllergens = z.infer<typeof OwnAllergens>;

export const SaveAllergensInput = z.discriminatedUnion('consent', [
    z.object({
        consent: z.literal(true),
        consentText: z.string().trim().min(1).max(2000),
        allergenIds: z.array(Id).max(100),
    }),
    z.object({ consent: z.literal(false) }),
]);
export type SaveAllergensInput = z.infer<typeof SaveAllergensInput>;

export const StockAlertInput = z.object({ dishId: Id, email });
export type StockAlertInput = z.infer<typeof StockAlertInput>;
