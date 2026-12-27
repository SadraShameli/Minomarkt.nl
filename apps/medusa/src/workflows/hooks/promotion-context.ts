import type { MedusaContainer } from '@medusajs/framework/types';
import { PromotionActions } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { updateCartPromotionsWorkflow } from '@medusajs/medusa/core-flows';
import { z } from 'zod';

import { checkWithRemembered } from '~/workflows/cart/apply-remembered';
import { SHOP_COUPONS } from '~/workflows/cart/check-coupon';
import { readCart } from '~/workflows/cart/read-cart';

const NO_COUPON = 'none';

const CartWithCodes = z.object({
    id: z.string(),
    promotions: z
        .array(z.object({ code: z.string().nullish() }).nullish())
        .nullish(),
});

function codesOn({ promotions }: z.infer<typeof CartWithCodes>): string[] {
    return (promotions ?? []).flatMap((promotion) =>
        promotion?.code ? [promotion.code] : [],
    );
}

async function readCouponsThatCount(
    scope: MedusaContainer,
    medusaCart: unknown,
    action: unknown,
    promoCodes: readonly string[],
): Promise<string[]> {
    const cart = CartWithCodes.parse(medusaCart);
    const codes =
        z.enum(PromotionActions).parse(action) === PromotionActions.REPLACE
            ? promoCodes
            : [...codesOn(cart), ...promoCodes];
    if (codes.length === 0) {
        return [];
    }
    const checked = await checkWithRemembered(
        scope,
        await readCart(scope, cart.id),
        codes,
    );
    return checked.flatMap(({ problem, promotionId }) =>
        problem === null && promotionId !== null ? [promotionId] : [],
    );
}

updateCartPromotionsWorkflow.hooks.setPromotionContext(
    async ({ action, cart, promo_codes }, { container }) => {
        const promotionIds = await readCouponsThatCount(
            container,
            cart,
            action,
            promo_codes,
        );
        return new StepResponse({
            [SHOP_COUPONS]:
                promotionIds.length > 0 ? promotionIds : [NO_COUPON],
        });
    },
);
