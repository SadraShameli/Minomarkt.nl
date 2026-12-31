import type { MedusaResponse } from '@medusajs/framework/http';
import { type OrderView, PaymentReturn } from '@minomarkt/shared/shapes/order';

import { readInput } from '~/api/read-input';
import {
    askedOrderOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { settleReturned } from '~/workflows/checkout/order-actions';
import {
    findAskedOrder,
    viewOfOrder,
} from '~/workflows/checkout/read-order-view';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    const { scope } = request;
    const language = languageOf(request);
    const { orderId } = await findAskedOrder(scope, askedOrderOf(request));
    const { redirectFailed } = readInput(PaymentReturn, request.body ?? {});
    await settleReturned(scope, orderId, redirectFailed);
    response
        .set('cache-control', 'no-store')
        .json(await viewOfOrder(scope, orderId, language));
}
