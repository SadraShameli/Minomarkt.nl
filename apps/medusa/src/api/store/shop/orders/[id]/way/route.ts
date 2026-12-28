import type { MedusaResponse } from '@medusajs/framework/http';
import {
    ChangeWayOfPayingInput,
    type PlacedOrder,
} from '@minomarkt/shared/shapes/order';

import { readInput } from '~/api/read-input';
import {
    actionOf,
    askedOrderOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { changeOrderWay } from '~/workflows/checkout/order-actions';
import { findAskedOrder } from '~/workflows/checkout/read-order-view';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<PlacedOrder>,
): Promise<void> {
    const { scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    const input = readInput(ChangeWayOfPayingInput, {
        ...actionOf(request),
        orderId,
    });
    response
        .set('cache-control', 'no-store')
        .json(await changeOrderWay(scope, input));
}
