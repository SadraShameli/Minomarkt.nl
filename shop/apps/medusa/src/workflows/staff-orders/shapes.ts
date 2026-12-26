import { ShopProblem } from '@minomarkt/shared/problems';
import * as z from 'zod';

export const SkippedOrder = z.object({
    number: z.string(),
    orderId: z.string(),
    problem: ShopProblem.nullable(),
});
export type SkippedOrder = z.infer<typeof SkippedOrder>;

export const SeveralAnswer = z.object({
    done: z.array(z.string()),
    skipped: z.array(SkippedOrder),
});
export type SeveralAnswer = z.infer<typeof SeveralAnswer>;
