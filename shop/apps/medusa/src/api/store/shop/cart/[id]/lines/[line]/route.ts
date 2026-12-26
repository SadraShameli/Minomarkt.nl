import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    ChangeLineInput,
} from '@minomarkt/shared/shapes/cart';

import { changeLine } from '../../../../../../../workflows/cart/change-line.ts';
import type { VisitorRequest } from '../../../../visitor.ts';
import { changeCart } from '../../../answer-with-cart.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { params, scope } = request;
    await changeCart(
        request,
        response,
        ChangeLineInput,
        { lineId: params.line },
        (input) => changeLine(scope).run({ input }),
    );
}
