import * as z from 'zod';

import { Id } from './basics.ts';

export const MovedKind = {
    Category: 'category',
    Dish: 'dish',
    Package: 'package',
    Tag: 'tag',
    Term: 'term',
} as const;

export type MovedKind = (typeof MovedKind)[keyof typeof MovedKind];

const Path = z.string().startsWith('/').max(500);

export const MovedAddress = z.object({
    kind: z.enum(MovedKind),
    id: Id,
    oldPath: Path,
    newPath: Path,
});

export type MovedAddress = z.infer<typeof MovedAddress>;
