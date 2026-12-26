import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    AddPackageInput,
    type CartView,
} from '@minomarkt/shared/shapes/cart';

import { addPackage } from '../../../../../../workflows/cart/add-package.ts';
import type { VisitorRequest } from '../../../visitor.ts';
import { changeCart } from '../../answer-with-cart.ts';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(request, response, AddPackageInput, {}, (input) =>
        addPackage(scope).run({ input }),
    );
}
