import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    RemoveLineInput,
} from '@minomarkt/shared/shapes/cart';

import { removeLine } from '../../../../../../../../workflows/cart/remove-line.ts';
import type { VisitorRequest } from '../../../../../visitor.ts';
import { changeCart } from '../../../../answer-with-cart.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { params, scope } = request;
    await changeCart(
        request,
        response,
        RemoveLineInput,
        { lineId: params.line },
        (input) => removeLine(scope).run({ input }),
    );
}
