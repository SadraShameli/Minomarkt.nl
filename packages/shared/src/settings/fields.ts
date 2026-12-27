import * as z from 'zod';

export const ShortText = z.string().trim().max(200);

export const RequiredText = ShortText.min(1);

export const HttpsAddress = z.url({ protocol: /^https$/ }).max(2000);

export const Digits = z.string().regex(/^\d{1,30}$/);

export const KeyText = z.string().trim().min(1).max(4000);

export const Share = z.number().min(0).max(1).multipleOf(0.01);

export function orEmpty(schema: z.ZodType<string, string>) {
    return z.union([z.literal(''), schema]).default('');
}

export function isWithoutDoubles(values: readonly string[]): boolean {
    const names = values.map((value) => value.toLowerCase());
    return new Set(names).size === names.length;
}
