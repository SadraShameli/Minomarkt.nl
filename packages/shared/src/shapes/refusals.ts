import * as z from 'zod';

import { RefusalKind } from '../values/people.ts';

export const MEASURING_REFUSAL = 'measuring';

export const VisitorNumber = z.string().regex(/^\d{1,20}\.\d{1,20}$/);
export type VisitorNumber = z.infer<typeof VisitorNumber>;

export const RefusalInput = z.discriminatedUnion('kind', [
    z.object({
        kind: z.enum([RefusalKind.Review, RefusalKind.Reminder]),
        key: z.string().min(1).max(500),
    }),
    z.object({
        kind: z.literal(MEASURING_REFUSAL),
        clientId: VisitorNumber,
    }),
]);
export type RefusalInput = z.infer<typeof RefusalInput>;
