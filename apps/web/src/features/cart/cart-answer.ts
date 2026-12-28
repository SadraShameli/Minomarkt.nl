import type { CartView } from '@minomarkt/shared/shapes/cart';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';

import type { PassedMessage } from '~/components/messages/passed-message';
import type { AddedPieces } from '~/features/measuring';

export interface KeptCart {
    readonly cart: CartView;
    readonly keptUntil: number;
}

export interface ToldAgain {
    readonly added: readonly AddedPieces[];
    readonly messages: readonly PassedMessage[];
}

export interface CartAnswer {
    readonly kept: KeptCart | null | undefined;
    readonly problem: ShopProblem | null;
    readonly told?: ToldAgain;
}

const SECONDS_IN_DAY = 86_400;

export function isLastDay(keptUntil: number): boolean {
    return keptUntil - Date.now() / 1000 < SECONDS_IN_DAY;
}
