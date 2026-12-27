import type { MedusaResponse } from '@medusajs/framework/http';
import {
    type ChangedOrder,
    ReopenCartInput,
} from '@minomarkt/shared/shapes/checkout';

import { reopenCart } from '~/workflows/checkout/reopen-cart';
import { readInput } from '~/api/read-input';
import {
    actorOf,
    askedOrderOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';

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
