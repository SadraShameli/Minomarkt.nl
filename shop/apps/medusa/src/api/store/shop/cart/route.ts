import type { MedusaResponse } from '@medusajs/framework/http';
import { type CartAnswer, MakeCartInput } from '@minomarkt/shared/shapes/cart';

import { makeCart } from '../../../../workflows/cart/make-cart.ts';
import { readCartView } from '../../../../workflows/cart-reading/read-cart-view.ts';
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
    const { result } = await makeCart(scope).run({ input });
    response.set('cache-control', 'no-store').json({
        cart: await readCartView(scope, result.cartId),
        cartId: result.cartId,
    });
}
