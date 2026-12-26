import * as z from 'zod';

import { HttpsAddress, orEmpty, Share, ShortText } from './fields.ts';

export const ErrorsSettings = z.object({
    enabled: z.boolean().default(true),
    environment: ShortText.default(''),
    sendPersonalData: z.boolean().default(false),
    serverDsn: orEmpty(HttpsAddress),
    serverTraces: Share.default(0),
    browserDsn: orEmpty(HttpsAddress),
    browserTraces: Share.default(0),
    sessionReplays: Share.default(0),
    errorReplays: Share.default(0),
});

export type ErrorsSettings = z.infer<typeof ErrorsSettings>;
