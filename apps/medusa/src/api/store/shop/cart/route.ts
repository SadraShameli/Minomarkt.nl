import type { MedusaResponse } from '@medusajs/framework/http';
import { type CartAnswer, MakeCartInput } from '@minomarkt/shared/shapes/cart';

import { readInput } from '~/api/read-input';
import {
    fieldsOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { readCartView } from '~/workflows/cart-reading/read-cart-view';
import { startCart } from '~/workflows/cart-reading/start-cart';

import { fromVisitor } from './answer-with-cart';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartAnswer>,
): Promise<void> {
    const { body, scope } = request;
    const input = readInput(MakeCartInput, {
        ...fieldsOf(body),
        ...fromVisitor(request),
    });
    const cartId = await startCart(scope, input);
    response.set('cache-control', 'no-store').json({
        cart: await readCartView(scope, cartId, languageOf(request)),
        cartId,
    });
}
