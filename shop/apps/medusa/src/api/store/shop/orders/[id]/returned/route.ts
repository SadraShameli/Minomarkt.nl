import type { MedusaResponse } from '@medusajs/framework/http';
import type { OrderView } from '@minomarkt/shared/shapes/order';

import { settleReturned } from '../../../../../../workflows/checkout/order-actions.ts';
import {
    findAskedOrder,
    viewOfOrder,
} from '../../../../../../workflows/checkout/read-order-view.ts';
import { askedOrderOf, type VisitorRequest } from '../../../visitor.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    const { scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    await settleReturned(scope, orderId);
    response
        .set('cache-control', 'no-store')
        .json(await viewOfOrder(scope, orderId));
}
