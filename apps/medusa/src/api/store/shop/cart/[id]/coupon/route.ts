import type { MedusaResponse } from '@medusajs/framework/http';
import type { Refusal } from '@minomarkt/shared/shapes/answers';
import {
    AddCouponInput,
    type CartView,
    RemoveCouponInput,
} from '@minomarkt/shared/shapes/cart';

import { changeCart } from '~/api/store/shop/cart/answer-with-cart';
import type { VisitorRequest } from '~/api/store/shop/visitor';
import { addCoupon } from '~/workflows/cart/add-coupon';
import { removeCoupon } from '~/workflows/cart/remove-coupon';

export async function POST(
    request: VisitorRequest,
    response: MedusaResponse<CartView | Refusal>,
): Promise<void> {
    const { scope } = request;
    await changeCart(request, response, AddCouponInput, {}, (input) =>
        addCoupon(scope).run({ input }),
    );
}

export async function DELETE(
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
