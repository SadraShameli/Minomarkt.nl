import type { MedusaResponse } from '@medusajs/framework/http';
import {
    type ChangedOrder,
    ReopenCartInput,
} from '@minomarkt/shared/shapes/checkout';

import { reopenCart } from '../../../../../../workflows/checkout/reopen-cart.ts';
import { readInput } from '../../../../../read-input.ts';
import {
    actorOf,
    askedOrderOf,
    type VisitorRequest,
} from '../../../visitor.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<ChangedOrder>,
): Promise<void> {
    const { body, scope } = request;
    const input = readInput(ReopenCartInput, body);
    response.set('cache-control', 'no-store').json(
        await reopenCart(scope, {
            actor: actorOf(request),
            asked: askedOrderOf(request),
            input,
        }),
    );
}
