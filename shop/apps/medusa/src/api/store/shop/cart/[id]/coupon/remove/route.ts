import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    type CartView,
    RemoveCouponInput,
} from '@minomarkt/shared/shapes/cart';

import { removeCoupon } from '~/workflows/cart/remove-coupon';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { changeCart } from '~/api/store/shop/cart/answer-with-cart';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(
        request,
        response,
        RemoveCouponInput,
        {},
        (input) => removeCoupon(scope).run({ input }),
        { mayLoseCoupons: false },
    );
}
