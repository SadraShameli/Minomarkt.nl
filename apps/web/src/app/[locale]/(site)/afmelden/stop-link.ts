import { RefusalKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

const LONGEST_KEY = 500;

export const StopLink = z.object({
    key: z.string().min(1).max(LONGEST_KEY),
    kind: z
        .enum([RefusalKind.Review, RefusalKind.Reminder])
        .default(RefusalKind.Review),
});
export type StopLink = z.infer<typeof StopLink>;
