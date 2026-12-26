import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    ChangePackageInput,
} from '@minomarkt/shared/shapes/cart';

import { changePackage } from '../../../../../../../workflows/cart/change-package.ts';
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
        ChangePackageInput,
        { packageKey: params.key },
        (input) => changePackage(scope).run({ input }),
    );
}
