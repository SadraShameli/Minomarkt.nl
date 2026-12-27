import type { MedusaResponse } from '@medusajs/framework/http';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import type { VisitorRequest } from '~/api/store/shop/visitor';
import { readCartView } from '~/workflows/cart-reading/read-cart-view';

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
