import * as z from 'zod';

import type { ShopProblem } from '../problems.ts';
import { ActionKey } from './basics.ts';
import type { CartView } from './cart.ts';

export type Refusal = ShopProblem & { readonly cart?: CartView };

export function isProblem<Result extends object>(
    answer: Refusal | Result,
): answer is Refusal {
    return 'code' in answer && 'values' in answer;
}

export const Received = z.object({ received: z.literal(true) });
export type Received = z.infer<typeof Received>;

export const CodeInput = z.object({ code: z.string().min(1).max(500) });
export type CodeInput = z.infer<typeof CodeInput>;

export const ActionInput = z.object({ key: ActionKey });
export type ActionInput = z.infer<typeof ActionInput>;
