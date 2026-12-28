import * as z from 'zod';

import {
    ShownOrder,
    ShownPickupDay,
} from '~/features/account/orders/shown-orders';

export const ShownOverview = z.object({
    first: z
        .object({
            day: ShownPickupDay.nullable(),
            heading: z.string(),
            isNext: z.boolean(),
            order: ShownOrder,
            parts: z.array(z.string()),
        })
        .nullable(),
    hasClaim: z.boolean(),
    recent: z.array(ShownOrder.extend({ shortDay: z.string() })),
    tiles: z.object({
        addresses: z.string().nullable(),
        points: z
            .object({
                slices: z.number(),
                text: z.string().nullable(),
                title: z.string(),
            })
            .nullable(),
        saved: z.string().nullable(),
    }),
});
export type ShownOverview = z.infer<typeof ShownOverview>;
