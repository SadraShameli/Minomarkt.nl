import type { MedusaResponse } from '@medusajs/framework/http';
import type { OrderView } from '@minomarkt/shared/shapes/order';

import {
    askedOrderOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { readOrderView } from '~/workflows/checkout/read-order-view';

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<OrderView>,
): Promise<void> {
    response
        .set('cache-control', 'no-store')
        .json(
            await readOrderView(
                request.scope,
                askedOrderOf(request),
                languageOf(request),
            ),
        );
}
