import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { ShopStatus } from '@minomarkt/shared/shapes/pickup';

import { readStatus } from '../../../../workflows/checkout/read-status.ts';

const ORDER_PASS_HEADER = 'x-order-pass';

export async function GET(
    request: MedusaRequest,
    response: MedusaResponse<ShopStatus>,
): Promise<void> {
    const orderPass = request.get(ORDER_PASS_HEADER) || null;
    if (orderPass !== null) {
        response.set('cache-control', 'no-store');
    }
    response.json(await readStatus(request.scope, orderPass));
}
