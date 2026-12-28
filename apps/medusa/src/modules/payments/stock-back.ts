import { z } from 'zod';

export const StockBack = z.object({
    choices: z.array(
        z.object({
            choiceId: z.string(),
            lineId: z.string(),
            pieces: z.number(),
        }),
    ),
    dishes: z.array(z.object({ lineId: z.string(), pieces: z.number() })),
});
export type StockBack = z.infer<typeof StockBack>;
