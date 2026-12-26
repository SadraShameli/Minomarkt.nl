import type { MedusaResponse } from '@medusajs/framework/http';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import { readCartView } from '../../../../../workflows/cart-reading/read-cart-view.ts';
import type { VisitorRequest } from '../../visitor.ts';
import { requireCartOfVisitor } from '../answer-with-cart.ts';

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<CartView>,
): Promise<void> {
    const cartId = await requireCartOfVisitor(request);
    response
        .set('cache-control', 'no-store')
        .json(await readCartView(request.scope, cartId));
}
