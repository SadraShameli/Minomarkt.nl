import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type {
    CartNotes,
    RemoveCouponInput,
} from '@minomarkt/shared/shapes/cart';

import { codesOf } from './apply-amounts.ts';
import { readRememberedCode } from './apply-remembered.ts';
import { changeCartOnce, changeOf, REFRESH } from './change-cart.ts';
import { readOpenCart } from './read-cart.ts';

export function notesWithout(
    { discountOrder, removedLines }: CartNotes,
    name: string,
): Pick<CartNotes, 'discountOrder' | 'removedLines'> {
    return {
        discountOrder: discountOrder.filter((other) => other !== name),
        removedLines: removedLines.map((removed) => ({
            ...removed,
            coupons: removed.coupons.filter((other) => other !== name),
        })),
    };
}

const planRemovedCoupon = createStep(
    'plan-removed-coupon',
    async ({ cartId, code: typedCode }: RemoveCouponInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        const wanted = typedCode.toLowerCase();
        const code =
            codesOf(cart).find((other) => other.toLowerCase() === wanted) ??
            typedCode;
        const remembered = await readRememberedCode(container, cart);
        return new StepResponse(
            changeOf(cartId, {
                answer: code,
                notes: {
                    ...notesWithout(cart.notes, code),
                    rememberedWelcome:
                        cart.notes.rememberedWelcome && code !== remembered,
                },
                refresh: {
                    ...REFRESH,
                    promoCodes: cart.promotions
                        .map((promotion) => promotion.code)
                        .filter((other) => other !== code),
                },
            }),
        );
    },
);

export const removeCoupon = createWorkflow(
    'remove-coupon',
    (input: WorkflowData<RemoveCouponInput>) => {
        const code = changeCartOnce(input, () => planRemovedCoupon(input));
        return new WorkflowResponse({ code });
    },
);
