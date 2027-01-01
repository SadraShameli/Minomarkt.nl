import type { MedusaResponse } from '@medusajs/framework/http';
import type { CheckoutCart } from '@minomarkt/shared/shapes/checkout';

import { readCartOfVisitor } from '~/api/store/shop/cart/answer-with-cart';
import type { VisitorRequest } from '~/api/store/shop/visitor';

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<CheckoutCart>,
): Promise<void> {
    const cart = await readCartOfVisitor(request);
    response.set('cache-control', 'no-store').json(cart);
}
