import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    RemoveLineInput,
} from '@minomarkt/shared/shapes/cart';

import { removeLine } from '~/workflows/cart/remove-line';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { changeCart } from '~/api/store/shop/cart/answer-with-cart';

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
