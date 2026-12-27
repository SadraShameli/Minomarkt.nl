import * as z from 'zod';

import { PrivacyKind } from '../values/people.ts';

export const PrivacyInput = z.object({ kind: z.enum(PrivacyKind) });
export type PrivacyInput = z.infer<typeof PrivacyInput>;

export const PrivacyAsked = z.object({
    kind: z.enum(PrivacyKind),
    waitsForOrders: z.boolean(),
});
export type PrivacyAsked = z.infer<typeof PrivacyAsked>;
