import * as z from 'zod/mini';

import { LONGEST_ID } from '../values/lengths.ts';

export const AlgoliaClick = z.object({
    dishId: z
        .string()
        .check(z.trim(), z.minLength(1), z.maxLength(LONGEST_ID)),
    queryNumber: z.string().check(z.maxLength(100)),
    listName: z.string().check(z.maxLength(200)),
});
export type AlgoliaClick = z.infer<typeof AlgoliaClick>;
