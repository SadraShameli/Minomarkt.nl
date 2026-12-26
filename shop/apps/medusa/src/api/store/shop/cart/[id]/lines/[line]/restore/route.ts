import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    RestoreLineInput,
} from '@minomarkt/shared/shapes/cart';

import { restoreLine } from '../../../../../../../../workflows/cart/restore-line.ts';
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
        RestoreLineInput,
        { removedKey: params.line },
        (input) => restoreLine(scope).run({ input }),
    );
}
