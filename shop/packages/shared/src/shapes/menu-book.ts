import * as z from 'zod';

import { Id } from './basics.ts';

export const MenuBookState = {
    NoBlock: 'no_block',
    NoPage: 'no_page',
    Ready: 'ready',
    SeveralBlocks: 'several_blocks',
} as const;

export type MenuBookState =
    (typeof MenuBookState)[keyof typeof MenuBookState];

export const MenuBookAnswer = z.discriminatedUnion('state', [
    z.object({ state: z.literal(MenuBookState.NoBlock) }),
    z.object({ state: z.literal(MenuBookState.NoPage) }),
    z.object({ state: z.literal(MenuBookState.SeveralBlocks) }),
    z.object({
        address: z.string().startsWith('/'),
        categories: z.array(
            z.object({ categoryId: Id, dishIds: z.array(Id) }),
        ),
        state: z.literal(MenuBookState.Ready),
        title: z.string(),
    }),
]);

export type MenuBookAnswer = z.infer<typeof MenuBookAnswer>;
