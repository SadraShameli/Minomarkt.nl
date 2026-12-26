import { ShopProblem } from '@minomarkt/shared/problems';
import { Amounts } from '@minomarkt/shared/shapes/amounts';
import { Dish, Package } from '@minomarkt/shared/shapes/catalogue';
import { LineChoices } from '@minomarkt/shared/shapes/choices';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import * as z from 'zod';

export const EntryWork = {
    Place: 'place',
    Preview: 'preview',
} as const;
export type EntryWork = (typeof EntryWork)[keyof typeof EntryWork];

export const ChangeWork = {
    Contact: 'contact',
    Order: 'order',
} as const;
export type ChangeWork = (typeof ChangeWork)[keyof typeof ChangeWork];

export const OrderMenu = z.object({
    dishes: z.array(Dish),
    packages: z.array(Package),
});
export type OrderMenu = z.infer<typeof OrderMenu>;

export const EnteredPreview = z.object({
    amounts: Amounts,
    lines: z.array(
        z.object({
            choices: LineChoices,
            lineId: z.string(),
            name: z.string(),
            pieces: z.int().positive(),
        }),
    ),
    pickupState: z.enum(PickupTimeState),
});
export type EnteredPreview = z.infer<typeof EnteredPreview>;

export const SkippedOrder = z.object({
    number: z.string(),
    orderId: z.string(),
    problem: ShopProblem.nullable(),
});
export type SkippedOrder = z.infer<typeof SkippedOrder>;

export const SeveralAnswer = z.object({
    done: z.array(z.string()),
    skipped: z.array(SkippedOrder),
});
export type SeveralAnswer = z.infer<typeof SeveralAnswer>;
