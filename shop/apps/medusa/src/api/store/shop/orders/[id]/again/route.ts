import type { MedusaResponse } from '@medusajs/framework/http';
import {
    OrderAgainInput,
    type OrderedAgain,
} from '@minomarkt/shared/shapes/checkout';

import { readCustomer } from '../../../../../../modules/people/access/require-customer.ts';
import { orderAgain } from '../../../../../../workflows/account/order-again.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    askedOrderOf,
    visitorActor,
    type VisitorRequest,
} from '../../../visitor.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderedAgain>,
): Promise<void> {
    const { auth_context, body, scope } = request;
    const input = readInput(OrderAgainInput, body);
    const customer = await readCustomer(scope, auth_context);
    response.set('cache-control', 'no-store').json(
        await orderAgain(scope, {
            actor: visitorActor(customer),
            asked: askedOrderOf(request),
            input,
        }),
    );
}
