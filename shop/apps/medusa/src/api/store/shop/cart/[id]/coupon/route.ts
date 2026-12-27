import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    AddCouponInput,
    type CartView,
} from '@minomarkt/shared/shapes/cart';

import { addCoupon } from '~/workflows/cart/add-coupon';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { changeCart } from '~/api/store/shop/cart/answer-with-cart';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(request, response, AddCouponInput, {}, (input) =>
        addCoupon(scope).run({ input }),
    );
}
