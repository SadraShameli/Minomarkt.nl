import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type PlacedOrder,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';

import { throwProblem } from '../../../../../../lib/problem.ts';
import { originOf } from '../../../../../../workflows/account/order-origin.ts';
import { orderAndPay } from '../../../../../../workflows/checkout/order-and-pay.ts';
import { requireOwnCart } from '../../../../../../workflows/checkout/own-cart.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actionOf,
    customerIdOf,
    type VisitorRequest,
} from '../../../visitor.ts';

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
    response: MedusaResponse<PlacedOrder>,
): Promise<void> {
    const { params, scope } = request;
    const cartId = params.id ?? '';
    await requireOwnCart(scope, { cartId, customerId: customerIdOf(request) });
    const action = actionOf(request);
    requireTime(action.pickup);
    const input = readInput(PlaceOrderInput, {
        ...action,
        cartId,
        overTheLimit: false,
    });
    const origin = await originOf(scope, cartId, input.origin);
    response
        .set('cache-control', 'no-store')
        .json(await orderAndPay(scope, { ...input, origin }));
}
