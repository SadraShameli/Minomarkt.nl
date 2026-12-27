import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    ChangeLineInput,
    RemoveLineInput,
} from '@minomarkt/shared/shapes/cart';

import { changeCart } from '~/api/store/shop/cart/answer-with-cart';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { changeLine } from '~/workflows/cart/change-line';
import { removeLine } from '~/workflows/cart/remove-line';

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

export async function DELETE(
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
