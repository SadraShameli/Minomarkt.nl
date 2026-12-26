import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type PlacedOrder,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { Channel } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../../../../../lib/problem.ts';
import { orderAndPay } from '../../../../../../workflows/checkout/order-and-pay.ts';
import { requireOwnCart } from '../../../../../../workflows/checkout/own-cart.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    fieldsOf,
    readCustomerId,
    visitorActor,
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
    const { body, params, scope } = request;
    const cartId = params.id ?? '';
    const customerId = await readCustomerId(request);
    await requireOwnCart(scope, { cartId, customerId });
    const fields = fieldsOf(body);
    requireTime(fields.pickup);
    const input = readInput(PlaceOrderInput, {
        ...fields,
        actor: visitorActor(customerId),
        cartId,
        channel: Channel.Site,
        overTheLimit: false,
    });
    response
        .set('cache-control', 'no-store')
        .json(await orderAndPay(scope, input));
}
