import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    ChangePackageInput,
    RemovePackageInput,
} from '@minomarkt/shared/shapes/cart';

import { changeCart } from '~/api/store/shop/cart/answer-with-cart';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { changePackage } from '~/workflows/cart/change-package';
import { removePackage } from '~/workflows/cart/remove-package';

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

export async function DELETE(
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
