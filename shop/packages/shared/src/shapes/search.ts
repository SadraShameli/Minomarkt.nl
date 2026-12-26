import * as z from 'zod';

import { Id } from './basics.ts';

const count = z.int().nonnegative();

export const FoundKind = { Dish: 'dish', Package: 'package' } as const;
export type FoundKind = (typeof FoundKind)[keyof typeof FoundKind];

export const SearchQuestion = z.object({
    word: z.string().trim().min(1).max(100),
    kind: z.enum(FoundKind).nullable().default(null),
});
export type SearchQuestion = z.infer<typeof SearchQuestion>;

export const SearchFound = z.object({
    dishIds: z.array(Id),
    packageIds: z.array(Id),
});
export type SearchFound = z.infer<typeof SearchFound>;

export const SearchWordInput = z.object({
    word: z.string().trim().min(1).max(100),
    results: count,
});
export type SearchWordInput = z.infer<typeof SearchWordInput>;
