import * as z from 'zod';

import { ContentPlace } from '../values/content-place.ts';
import { Id } from './basics.ts';
import { StaffPerson } from './staff.ts';

export const ContentCodeInput = z.object({
    code: z.string().min(1).max(500),
    place: z.enum(ContentPlace),
    state: z.string().min(1).max(500),
});
export type ContentCodeInput = z.infer<typeof ContentCodeInput>;

export const ContentHandle = z.object({
    handle: z.string().regex(/^[\w-]{43,200}$/),
});
export type ContentHandle = z.infer<typeof ContentHandle>;

export const ContentHandleInput = ContentHandle.extend({
    place: z.enum(ContentPlace),
});
export type ContentHandleInput = z.infer<typeof ContentHandleInput>;

export const ContentPerson = StaffPerson.pick({
    name: true,
    role: true,
}).extend({ userId: Id });
export type ContentPerson = z.infer<typeof ContentPerson>;
