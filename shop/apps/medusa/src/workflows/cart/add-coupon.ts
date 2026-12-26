import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { AddCouponInput } from '@minomarkt/shared/shapes/cart';

import { throwProblem } from '../../lib/problem.ts';
import { codesOf } from './apply-amounts.ts';
import { readRememberedCode } from './apply-remembered.ts';
import { changeCartOnce, changeOf, REFRESH } from './change-cart.ts';
import { checkCoupons, findCode, staysOnCart } from './check-coupon.ts';
import { readOpenCart } from './read-cart.ts';

const planAddedCoupon = createStep(
    'plan-added-coupon',
    async ({ cartId, code: typedCode }: AddCouponInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        const code = await findCode(container, typedCode);
        const present = codesOf(cart);
        if (present.includes(code)) {
            throwProblem(ProblemCode.CouponAlreadyAdded, { code });
        }
        const remembered = await readRememberedCode(container, cart);
        const typed = present.filter((other) => other !== remembered);
        const checked = await checkCoupons(container, cart, [...typed, code]);
        const added = checked.find((coupon) => coupon.code === code);
        if (added?.problem && !staysOnCart(added)) {
            throwProblem(added.problem.code, added.problem.values);
        }
        const linked = cart.promotions
            .map((promotion) => promotion.code)
            .filter((other) => other !== remembered);
        return new StepResponse(
            changeOf(cartId, {
                answer: code,
                notes: {
                    discountOrder: [...cart.notes.discountOrder, code],
                    rememberedWelcome:
                        cart.notes.rememberedWelcome && code !== remembered,
                },
                refresh: { ...REFRESH, promoCodes: [...linked, code] },
            }),
        );
    },
);

export const addCoupon = createWorkflow(
    'add-coupon',
    (input: WorkflowData<AddCouponInput>) => {
        const code = changeCartOnce(input, () => planAddedCoupon(input));
        return new WorkflowResponse({ code });
    },
);
