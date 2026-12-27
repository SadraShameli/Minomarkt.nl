import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { AddCouponInput } from '@minomarkt/shared/shapes/cart';

import { throwProblem } from '~/lib/problem';
import { codesOf } from './apply-amounts.ts';
import { isOnCart, readRememberedCode } from './apply-remembered.ts';
import { changeCartOnce, changeOf, REFRESH } from './change-cart.ts';
import {
    checkCoupons,
    codeThatStandsAlone,
    findCode,
    staysOnCart,
} from './check-coupon.ts';
import { readOpenCart } from './read-cart.ts';

const planAddedCoupon = createStep(
    'plan-added-coupon',
    async ({ cartId, code: typedCode }: AddCouponInput, { container }) => {
        const [cart, code] = await Promise.all([
            readOpenCart(container, cartId),
            findCode(container, typedCode),
        ]);
        const [remembered, lonely] = await Promise.all([
            readRememberedCode(container, cart),
            codeThatStandsAlone(container, [code]),
        ]);
        const present = codesOf(cart).filter(
            (other) => other !== remembered || isOnCart(cart, other),
        );
        if (present.includes(code)) {
            throwProblem(ProblemCode.CouponAlreadyAdded, { code });
        }
        const standsAlone = lonely !== null;
        const staying = standsAlone ? [] : present;
        const checked = await checkCoupons(container, cart, [
            ...staying,
            code,
        ]);
        const added = checked.find((coupon) => coupon.code === code);
        if (added?.problem && (standsAlone || !staysOnCart(added))) {
            throwProblem(added.problem.code, added.problem.values);
        }
        const replacesWelcome =
            standsAlone && remembered !== null && present.includes(remembered);
        const linked = cart.promotions
            .map((promotion) => promotion.code)
            .filter((other) => staying.includes(other));
        return new StepResponse(
            changeOf(cartId, {
                answer: code,
                notes: {
                    discountOrder: standsAlone
                        ? [code]
                        : [...cart.notes.discountOrder, code],
                    ...(standsAlone && { pointsWanted: 0 }),
                    rememberedWelcome:
                        cart.notes.rememberedWelcome &&
                        code !== remembered &&
                        !replacesWelcome,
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
