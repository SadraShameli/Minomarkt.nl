import { Id } from '@minomarkt/shared/shapes/basics';
import { PointsKind } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import { ShownList } from '~/features/account/list/shown-list';

export const ShownPoints = z.object({
    balance: z.string(),
    conditions: z.string(),
    entries: z.array(
        z.object({
            at: z.string(),
            id: Id,
            kind: z.enum(PointsKind).nullable(),
            order: z
                .object({ number: z.string(), text: z.string() })
                .nullable(),
            points: z.string(),
            title: z.string(),
            value: z.string(),
        }),
    ),
    list: ShownList,
    opening: z.object({
        balance: z.int(),
        goal: z.string().nullable(),
        progress: z
            .object({
                label: z.string(),
                reached: z.number(),
                target: z.number(),
                text: z.string(),
            })
            .nullable(),
        slices: z.number(),
        unit: z.string(),
        worth: z.string().nullable(),
    }),
    worth: z.string(),
});
export type ShownPoints = z.infer<typeof ShownPoints>;
