import { Day, Id } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import * as z from 'zod';

import { ShownList } from '~/features/account/list/shown-list';

import { OrderStepToTake } from './order-step';

export const ShownPickupDay = z.object({
    day: Day,
    isToday: z.boolean(),
    other: z.string(),
    today: z.string(),
});

const OrderTitleText = z.object({
    full: z.string(),
    variants: z.array(
        z.object({
            fitsFrom: z.number(),
            fitsUntil: z.number(),
            text: z.string(),
        }),
    ),
});

export const ShownOrder = z.object({
    action: z.object({
        long: z.string(),
        named: z.string(),
        short: z.string(),
        step: z.enum(OrderStepToTake),
    }),
    difference: z.string().nullable(),
    isInHand: z.boolean(),
    number: Id,
    numberText: z.string(),
    photos: z.array(Photo),
    pickup: z
        .object({ clock: z.string(), day: ShownPickupDay })
        .nullable(),
    pieces: z.string(),
    placedAt: z.array(z.string()),
    state: z.string(),
    steps: z.array(
        z.object({
            isCurrent: z.boolean(),
            isDone: z.boolean(),
            label: z.string(),
        }),
    ),
    title: OrderTitleText,
    total: z.string(),
});
export type ShownOrder = z.infer<typeof ShownOrder>;

export const ShownOrders = z.object({
    list: ShownList,
    orders: z.array(ShownOrder),
});
export type ShownOrders = z.infer<typeof ShownOrders>;
