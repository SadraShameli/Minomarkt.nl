import type { MedusaResponse } from '@medusajs/framework/http';
import { type CartAnswer, MakeCartInput } from '@minomarkt/shared/shapes/cart';

import { readCartView } from '../../../../workflows/cart-reading/read-cart-view.ts';
import { startCart } from '../../../../workflows/cart-reading/start-cart.ts';
import { readInput } from '../../../read-input.ts';
import { fieldsOf, type VisitorRequest } from '../visitor.ts';
import { fromVisitor } from './answer-with-cart.ts';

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
        cart: await readCartView(scope, cartId),
        cartId,
    });
}
