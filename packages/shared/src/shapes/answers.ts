import type { CartView } from './cart.ts';
import type { ShopProblem } from './problem.ts';

export type Refusal = ShopProblem & { readonly cart?: CartView };

export function isProblem(answer: object): answer is Refusal {
    return 'code' in answer && 'values' in answer;
}
