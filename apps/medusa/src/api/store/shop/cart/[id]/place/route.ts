import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { ChosenTime } from '@minomarkt/shared/shapes/cart-details';
import {
    type PlacedOrder,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';

import { readInput } from '~/api/read-input';
import {
    answerWithCart,
    requireCartOfVisitor,
} from '~/api/store/shop/cart/answer-with-cart';
import {
    actionOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { throwProblem } from '~/lib/problem';
import { originOf } from '~/workflows/account/order-origin';
import { orderAndPay } from '~/workflows/checkout/order-and-pay';

function requireTime(pickup: unknown): void {
    if (pickup === undefined || pickup === null) {
        throwProblem(ProblemCode.TimeMissing, {});
    }
    if (!ChosenTime.safeParse(pickup).success) {
        throwProblem(ProblemCode.TimeInvalid, {});
    }
}

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<PlacedOrder | Refusal>,
): Promise<void> {
    const { scope } = request;
    const cartId = await requireCartOfVisitor(request);
    await answerWithCart(request, response, cartId, async () => {
        const action = actionOf(request);
        requireTime(action.pickup);
        const input = readInput(PlaceOrderInput, {
            ...action,
            cartId,
            language: languageOf(request),
            overTheLimit: false,
        });
        const origin = await originOf(scope, cartId, input.origin);
        return orderAndPay(scope, { ...input, origin });
    });
}
