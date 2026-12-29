import * as z from 'zod';

export const ShownList = z.object({
    advice: z.string(),
    choices: z.array(
        z.object({
            isActive: z.boolean(),
            isAvailable: z.boolean(),
            label: z.string(),
            url: z.string(),
            value: z.string(),
        }),
    ),
    clearLabel: z.string(),
    count: z.string(),
    hasNone: z.boolean(),
    isFiltered: z.boolean(),
    page: z.int().positive(),
    pageAddresses: z.array(z.string()),
    word: z.string(),
});
export type ShownList = z.infer<typeof ShownList>;
