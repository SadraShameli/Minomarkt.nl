import type { MedusaResponse } from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type PlacedOrder,
    PlaceOrderInput,
} from '@minomarkt/shared/shapes/order';
import { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import { Channel } from '@minomarkt/shared/values/people';

import { throwProblem } from '../../../../../../lib/problem.ts';
import { readCustomer } from '../../../../../../modules/people/access/require-customer.ts';
import { originOf } from '../../../../../../workflows/account/order-origin.ts';
import { orderAndPay } from '../../../../../../workflows/checkout/order-and-pay.ts';
import { requireOwnCart } from '../../../../../../workflows/checkout/own-cart.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    fieldsOf,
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
    { auth_context, body, params, scope }: VisitorRequest,
    response: MedusaResponse<PlacedOrder>,
): Promise<void> {
    const cartId = params.id ?? '';
    const customer = await readCustomer(scope, auth_context);
    await requireOwnCart(scope, {
        cartId,
        customerId: customer?.customerId ?? null,
    });
    const fields = fieldsOf(body);
    requireTime(fields.pickup);
    const input = readInput(PlaceOrderInput, {
        ...fields,
        actor: visitorActor(customer),
        cartId,
        channel: Channel.Site,
        overTheLimit: false,
    });
    const origin = await originOf(scope, cartId, input.origin);
    response
        .set('cache-control', 'no-store')
        .json(await orderAndPay(scope, { ...input, origin }));
}
