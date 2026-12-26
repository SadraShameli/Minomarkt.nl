import * as z from 'zod';

import { RefusalKind } from '../values/people.ts';

export const MEASURING_REFUSAL = 'measuring';

export const RefusalInput = z.discriminatedUnion('kind', [
    z.object({
        kind: z.enum([RefusalKind.Review, RefusalKind.Reminder]),
        key: z.string().min(1).max(500),
    }),
    z.object({
        kind: z.literal(MEASURING_REFUSAL),
        clientId: z.string().min(1).max(100),
    }),
]);
export type RefusalInput = z.infer<typeof RefusalInput>;
