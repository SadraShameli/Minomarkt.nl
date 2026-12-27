import * as z from 'zod';

import { KeyText, ShortText } from './fields.ts';

export const SearchSettings = z.object({
    enabled: z.boolean().default(true),
    appId: ShortText.default(''),
    searchKey: ShortText.default(''),
});

export type SearchSettings = z.infer<typeof SearchSettings>;

export const SearchKeys = z.object({ writeKey: KeyText });
