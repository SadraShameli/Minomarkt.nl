import * as z from 'zod';

const text = z.string().trim().min(1);

export const PostcodeAnswer = z.object({ city: text, street: text });
export type PostcodeAnswer = z.infer<typeof PostcodeAnswer>;
