import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    POINTS_DISCOUNT,
    type SetPointsInput,
} from '@minomarkt/shared/shapes/cart';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { POINTS_MODULE } from '../../modules/points/index.ts';
import type { PointsService } from '../../modules/points/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { calculateCart } from './apply-amounts.ts';
import { changeCartOnce, changeOf, REFRESH } from './change-cart.ts';
import { codeThatStandsAlone, staysOnCart } from './check-coupon.ts';
import { readOpenCart, type ShopCart } from './read-cart.ts';
import { notesWithout } from './remove-coupon.ts';

async function requirePoints(
    scope: MedusaContainer,
    cart: ShopCart,
    points: number,
): Promise<void> {
    if (cart.customer === null) {
        throwProblem(ProblemCode.NotAllowed, {});
    }
    const { enabled, minimumPoints } = await readSettings(SettingGroup.Points);
    if (!enabled) {
        throwProblem(ProblemCode.PointsTooFew, { balance: 0 });
    }
    if (points < minimumPoints) {
        throwProblem(ProblemCode.PointsMinimum, { minimum: minimumPoints });
    }
    const { free } = await scope
        .resolve<PointsService>(POINTS_MODULE)
        .readBalance(cart.customer.id);
    if (points > free) {
        throwProblem(ProblemCode.PointsTooFew, { balance: free });
    }
    const { amounts, coupons } = await calculateCart(scope, {
        ...cart,
        notes: { ...cart.notes, pointsWanted: points },
    });
    const lonely = await codeThatStandsAlone(
        scope,
        coupons.filter(staysOnCart).map(({ code }) => code),
    );
    if (lonely !== null) {
        throwProblem(ProblemCode.CouponStandsAlone, { code: lonely });
    }
    if (points > amounts.pointsSpent) {
        throwProblem(ProblemCode.PointsMaximum, {
            maximum: amounts.pointsSpent,
        });
    }
}

const planPoints = createStep(
    'plan-points',
    async ({ cartId, points }: SetPointsInput, { container }) => {
        const cart = await readOpenCart(container, cartId);
        if (points > 0) {
            await requirePoints(container, cart, points);
        }
        return new StepResponse(
            changeOf(cartId, {
                answer: cartId,
                notes: {
                    ...(points === 0 &&
                        notesWithout(cart.notes, POINTS_DISCOUNT)),
                    pointsWanted: points,
                },
                refresh: REFRESH,
            }),
        );
    },
);

export const setPoints = createWorkflow(
    'set-points',
    (input: WorkflowData<SetPointsInput>) => {
        const cartId = changeCartOnce(input, () => planPoints(input));
        return new WorkflowResponse({ cartId });
    },
);
