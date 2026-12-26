import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    AddDishInput,
    type CartView,
} from '@minomarkt/shared/shapes/cart';

import { addDish } from '../../../../../../workflows/cart/add-dish.ts';
import type { VisitorRequest } from '../../../visitor.ts';
import { changeCart } from '../../answer-with-cart.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(request, response, AddDishInput, {}, (input) =>
        addDish(scope).run({ input }),
    );
}
