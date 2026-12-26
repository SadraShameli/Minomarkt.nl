import type { ShopProblem } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';

export interface KeptCart {
    readonly cart: CartView;
    readonly keptUntil: number;
}

export interface CartAnswer {
    readonly kept: KeptCart | null | undefined;
    readonly problem: ShopProblem | null;
}
