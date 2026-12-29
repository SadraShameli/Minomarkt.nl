import * as z from 'zod';

import { HttpsAddress, orEmpty } from './fields.ts';

const HOURS_IN_SEVEN_DAYS = 168;

export const ReviewsSettings = z.object({
    googleUrl: orEmpty(HttpsAddress),
    shopGoogleUrl: orEmpty(HttpsAddress),
    delayHours: z.int().min(1).lt(HOURS_IN_SEVEN_DAYS).default(12),
    pauseDays: z.int().nonnegative().default(30),
});

export type ReviewsSettings = z.infer<typeof ReviewsSettings>;
