import type { MedusaResponse } from '@medusajs/framework/http';
import type { CheckoutCart } from '@minomarkt/shared/shapes/checkout';

import { readOwnCart } from '~/api/store/shop/cart/answer-with-cart';
import { languageOf, type VisitorRequest } from '~/api/store/shop/visitor';
import { readCheckoutCart } from '~/workflows/cart-reading/read-cart-view';

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse<CheckoutCart>,
): Promise<void> {
    const cart = await readOwnCart(request, (cartId) =>
        readCheckoutCart(request.scope, cartId, languageOf(request)),
    );
    response.set('cache-control', 'no-store').json(cart);
}
