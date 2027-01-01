import type { MedusaResponse } from '@medusajs/framework/http';
import type { CartView } from '@minomarkt/shared/shapes/cart';

import { readCartOfVisitor } from '~/api/store/shop/cart/answer-with-cart';
import type { VisitorRequest } from '~/api/store/shop/visitor';

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<CartView>,
): Promise<void> {
    const { cart } = await readCartOfVisitor(request);
    response.set('cache-control', 'no-store').json(cart);
}
