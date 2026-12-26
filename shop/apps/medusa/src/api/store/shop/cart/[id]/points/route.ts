import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    SetPointsInput,
} from '@minomarkt/shared/shapes/cart';

import { setPoints } from '../../../../../../workflows/cart/set-points.ts';
import type { VisitorRequest } from '../../../visitor.ts';
import { changeCart } from '../../answer-with-cart.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(request, response, SetPointsInput, {}, (input) =>
        setPoints(scope).run({ input }),
    );
}
