import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    ChangePackageInput,
} from '@minomarkt/shared/shapes/cart';

import { changePackage } from '~/workflows/cart/change-package';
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
        ChangePackageInput,
        { packageKey: params.key },
        (input) => changePackage(scope).run({ input }),
    );
}
