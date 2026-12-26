import type { MedusaContainer } from '@medusajs/framework/types';
import { PromotionActions } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { updateCartPromotionsWorkflow } from '@medusajs/medusa/core-flows';
import { ProblemCode } from '@minomarkt/shared/problems';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { checkCoupons, SHOP_COUPONS } from '../cart/check-coupon.ts';
import { readCart } from '../cart/read-cart.ts';

export const CHECKED_COUPONS = { shop_checked_coupons: true } as const;

const NO_COUPON = 'none';

const CheckedCoupons = z.object({ shop_checked_coupons: z.literal(true) });

const CartWithCodes = z.object({
    id: z.string(),
    promotions: z
        .array(z.object({ code: z.string().nullish() }).nullish())
        .nullish(),
});

const Start = z.object({
    input: z.object({
        promo_codes: z.array(z.string()).nullish(),
        additional_data: z.unknown().optional(),
    }),
    cart: CartWithCodes,
});

function codesOn({ promotions }: z.infer<typeof CartWithCodes>): string[] {
    return (promotions ?? []).flatMap((promotion) =>
        promotion?.code ? [promotion.code] : [],
    );
}

export function requireKnownCodes(start: unknown): void {
    const { cart, input } = Start.parse(start);
    const known = codesOn(cart);
    const isNew = (input.promo_codes ?? []).some(
        (code) => !known.includes(code),
    );
    if (isNew && !CheckedCoupons.safeParse(input.additional_data).success) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
}

export async function readCouponsThatCount(
    scope: MedusaContainer,
    medusaCart: unknown,
    action: PromotionActions,
    promoCodes: readonly string[],
): Promise<string[]> {
    const cart = CartWithCodes.parse(medusaCart);
    const codes =
        action === PromotionActions.REPLACE
            ? promoCodes
            : [...codesOn(cart), ...promoCodes];
    if (codes.length === 0) {
        return [];
    }
    const checked = await checkCoupons(
        scope,
        await readCart(scope, cart.id),
        codes,
    );
    return checked.flatMap(({ problem, promotionId }) =>
        problem === null && promotionId !== null ? [promotionId] : [],
    );
}

updateCartPromotionsWorkflow.hooks.validate((start) => {
    requireKnownCodes(start);
});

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
