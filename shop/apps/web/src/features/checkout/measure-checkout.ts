import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import {
    measureAddPaymentInfo,
    measureCheckoutRejected,
} from '~/features/measuring';
import type { ChosenWay } from '~/features/order';

import type { OrderAnswer } from './place-order';

export function measureSentOrder(
    cart: CartView,
    chosen: ChosenWay | null,
): void {
    if (chosen !== null) {
        measureAddPaymentInfo(cart, chosen);
    }
}

export function measureRefusal(problem: ShopProblem): void {
    if (problem.code !== ProblemCode.CartAlreadyOrdered) {
        measureCheckoutRejected(problem);
    }
}

export function measureAnswer(answer: OrderAnswer | null): void {
    if (answer === null) {
        measureCheckoutRejected(null);
    } else if ('problem' in answer) {
        measureRefusal(answer.problem);
    }
}
