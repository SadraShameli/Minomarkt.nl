import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    RemovePackageInput,
} from '@minomarkt/shared/shapes/cart';

import { removePackage } from '~/workflows/cart/remove-package';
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
        RemovePackageInput,
        { packageKey: params.key },
        (input) => removePackage(scope).run({ input }),
    );
}
