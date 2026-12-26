import * as z from 'zod';

import { Id } from '../shapes/basics.ts';

export const WelcomeSettings = z
    .object({
        enabled: z.boolean().default(false),
        promotionId: Id.nullable().default(null),
    })
    .refine(({ enabled, promotionId }) => !enabled || promotionId !== null, {
        path: ['promotionId'],
    });

export type WelcomeSettings = z.infer<typeof WelcomeSettings>;
