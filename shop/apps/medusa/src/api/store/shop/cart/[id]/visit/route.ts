import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import { type CartView, KeepCartInput } from '@minomarkt/shared/shapes/cart';

import { keepCart } from '../../../../../../workflows/cart/keep-cart.ts';
import type { VisitorRequest } from '../../../visitor.ts';
import { changeCart } from '../../answer-with-cart.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(request, response, KeepCartInput, {}, (input) =>
        keepCart(scope).run({ input }),
    );
}
