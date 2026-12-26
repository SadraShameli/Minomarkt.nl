import type { MedusaResponse } from '@medusajs/framework/http';
import {
    OrderAgainInput,
    type OrderedAgain,
} from '@minomarkt/shared/shapes/checkout';

import { orderAgain } from '../../../../../../workflows/account/order-again.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actorOf,
    askedOrderOf,
    type VisitorRequest,
} from '../../../visitor.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderedAgain>,
): Promise<void> {
    const { body, scope } = request;
    const input = readInput(OrderAgainInput, body);
    response.set('cache-control', 'no-store').json(
        await orderAgain(scope, {
            actor: actorOf(request),
            asked: askedOrderOf(request),
            input,
        }),
    );
}
