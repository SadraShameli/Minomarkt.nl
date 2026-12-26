import type { MedusaResponse } from '@medusajs/framework/http';
import type { OrderView } from '@minomarkt/shared/shapes/order';

import { readOrderView } from '../../../../../workflows/checkout/read-order-view.ts';
import { askedOrderOf, type VisitorRequest } from '../../visitor.ts';

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    response
        .set('cache-control', 'no-store')
        .json(await readOrderView(request.scope, askedOrderOf(request)));
}
