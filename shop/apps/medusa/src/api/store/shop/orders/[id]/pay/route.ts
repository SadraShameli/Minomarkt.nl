import type { MedusaResponse } from '@medusajs/framework/http';
import {
    type PlacedOrder,
    RetryPaymentInput,
} from '@minomarkt/shared/shapes/order';

import { payOrder } from '~/workflows/checkout/order-actions';
import { findAskedOrder } from '~/workflows/checkout/read-order-view';
import { readInput } from '~/api/read-input';
import {
    actionOf,
    askedOrderOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<PlacedOrder>,
): Promise<void> {
    const { scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    const input = readInput(RetryPaymentInput, {
        ...actionOf(request),
        orderId,
    });
    response
        .set('cache-control', 'no-store')
        .json(await payOrder(scope, input));
}
