import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    AddPackageInput,
    type CartView,
} from '@minomarkt/shared/shapes/cart';

import { addPackage } from '~/workflows/cart/add-package';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { changeCart } from '~/api/store/shop/cart/answer-with-cart';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(request, response, AddPackageInput, {}, (input) =>
        addPackage(scope).run({ input }),
    );
}
