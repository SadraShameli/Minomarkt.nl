import * as z from 'zod';

import { Id } from './basics.ts';
import { StaffPerson } from './staff.ts';

export const ContentCodeInput = z.object({
    code: z.string().min(1).max(500),
    state: z.string().min(1).max(500),
});
export type ContentCodeInput = z.infer<typeof ContentCodeInput>;

export const ContentHandle = z.object({
    handle: z.string().regex(/^[\w-]{43,200}$/),
});
export type ContentHandle = z.infer<typeof ContentHandle>;

export const ContentPerson = StaffPerson.pick({
    name: true,
    role: true,
}).extend({ userId: Id });
export type ContentPerson = z.infer<typeof ContentPerson>;
