import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

export interface KeptCart {
    readonly cart: CartView;
    readonly keptUntil: number;
}

export interface CartAnswer {
    readonly kept: KeptCart | null | undefined;
    readonly problem: ShopProblem | null;
}

const SECONDS_IN_DAY = 86_400;

export function isLastDay(keptUntil: number): boolean {
    return keptUntil - Date.now() / 1000 < SECONDS_IN_DAY;
}
