import { z } from 'zod';

export const LIVE_ADDRESS = '/admin/shop/live';

export const LiveKind = {
    Order: 'order',
    Refund: 'refund',
    Request: 'request',
    Review: 'review',
    Settings: 'settings',
} as const;

export type LiveKind = (typeof LiveKind)[keyof typeof LiveKind];

export const LiveChange = z.strictObject({
    ids: z.array(z.string()),
    kind: z.enum(LiveKind),
});

export type LiveChange = z.infer<typeof LiveChange>;
