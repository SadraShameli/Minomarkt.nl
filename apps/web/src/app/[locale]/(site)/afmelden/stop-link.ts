import { RefusalKind } from '@minomarkt/shared/values/people';
import * as z from 'zod';

import { Parameter } from '~/lib/parameters';

const LONGEST_KEY = 500;

const KINDS = {
    beoordeling: RefusalKind.Review,
    herinnering: RefusalKind.Reminder,
} as const;

export const StopLink = z.object({
    key: z.string().min(1).max(LONGEST_KEY),
    kind: z.enum([RefusalKind.Review, RefusalKind.Reminder]),
});
export type StopLink = z.infer<typeof StopLink>;

export const StopAddress = z
    .object({
        [Parameter.Key]: z.string().optional(),
        [Parameter.Kind]: z
            .enum(['beoordeling', 'herinnering'])
            .default('beoordeling'),
        key: z.string().optional(),
    })
    .transform((asked) => ({
        key: asked[Parameter.Key] ?? asked.key,
        kind: KINDS[asked[Parameter.Kind]],
    }))
    .pipe(StopLink);
