import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type PlacedOrder,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';

import { throwProblem } from '../../../../../../lib/problem.ts';
import { originOf } from '../../../../../../workflows/account/order-origin.ts';
import { orderAndPay } from '../../../../../../workflows/checkout/order-and-pay.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actionOf,
    type VisitorRequest,
} from '../../../visitor.ts';
import {
    answerWithCart,
    requireCartOfVisitor,
} from '../../answer-with-cart.ts';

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
    await answerWithCart(scope, response, cartId, async () => {
        const action = actionOf(request);
        requireTime(action.pickup);
        const input = readInput(PlaceOrderInput, {
            ...action,
            cartId,
            overTheLimit: false,
        });
        const origin = await originOf(scope, cartId, input.origin);
        return orderAndPay(scope, { ...input, origin });
    });
}
