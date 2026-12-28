import * as z from 'zod';

import { PaperLayout } from '../values/order.ts';
import { receiptDataSchema } from './receipt.ts';

const Secret = z.string().length(64);

export const ClaimedJob = z.object({
    attempt: z.int().positive(),
    cssUrl: z.url(),
    data: receiptDataSchema,
    html: z.string(),
    id: z.uuid(),
    layout: z.enum(PaperLayout),
    leaseToken: Secret,
    leaseUntil: z.int(),
    receiptHash: Secret,
});
export type ClaimedJob = z.infer<typeof ClaimedJob>;

export const ClaimAnswer = z.object({ job: ClaimedJob.nullable() });
export type ClaimAnswer = z.infer<typeof ClaimAnswer>;

export const DoneAnswer = z.object({ ok: z.literal(true) });
