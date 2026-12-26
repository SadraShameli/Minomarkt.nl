import * as z from 'zod';

import { Cents, Id, Pieces } from './basics.ts';

export const CouponConditions = z
    .object({
        minimumCents: Cents.nullable(),
        maximumCents: Cents.nullable(),
        notWithOffers: z.boolean(),
        onlyDishIds: z.array(Id),
        onlyCategoryIds: z.array(Id),
        notDishIds: z.array(Id),
        notCategoryIds: z.array(Id),
        maximumPieces: Pieces.nullable(),
        allowedEmails: z.array(z.string().trim().toLowerCase().min(1).max(200)),
        standsAlone: z.boolean(),
        timesPerPerson: z.int().positive().nullable(),
        timesInTotal: z.int().positive().nullable(),
    })
    .refine(
        ({ minimumCents, maximumCents }) =>
            minimumCents === null ||
            maximumCents === null ||
            maximumCents >= minimumCents,
        { path: ['maximumCents'], error: 'maximum_below_minimum' },
    );
export type CouponConditions = z.infer<typeof CouponConditions>;
