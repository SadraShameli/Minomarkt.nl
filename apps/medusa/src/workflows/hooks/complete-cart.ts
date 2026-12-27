import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { StepResponse } from '@medusajs/framework/workflows-sdk';
import { completeCartWorkflow } from '@medusajs/medusa/core-flows';
import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Day } from '@minomarkt/shared/shapes/basics';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { COUPONS_MODULE } from '~/modules/coupons/index';
import type { CouponsService } from '~/modules/coupons/service';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { TimeRule } from '~/modules/pickup/times';
import { POINTS_MODULE } from '~/modules/points/index';
import { PointsCause, type PointsService } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';

import { calculateCart, type CalculatedCart } from '../cart/apply-amounts.ts';
import { readCart, type ShopCart } from '../cart/read-cart.ts';
import {
    type HoldOwner,
    type Holds,
    putHoldsBack,
    readHolds,
} from '../payments/take-again.ts';

const CHECKOUT_MINUTES = 5;

const OrderLinks = z.array(z.object({ order_id: z.string() }));

const StartOfOrder = z.object({
    id: z.string(),
    over_the_limit_by: z.string().nullish(),
});

export type StartOfOrder = z.infer<typeof StartOfOrder>;

export interface TakenHolds {
    readonly before: Holds;
    readonly owner: HoldOwner;
}

export async function findOrderOfCart(
    scope: MedusaContainer,
    cartId: string,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_cart',
            fields: ['order_id'],
            filters: { cart_id: cartId },
        });
    const [link] = OrderLinks.parse(data);
    return link?.order_id ?? null;
}

export async function readPreorderDay(
    scope: MedusaContainer,
    { lines }: ShopCart,
): Promise<Day | null> {
    const details = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishDetails({
            product_id: [...new Set(lines.map(({ dishId }) => dishId))],
        });
    return (
        details.find(({ preorder_day }) => preorder_day !== null)
            ?.preorder_day ?? null
    );
}

async function takePlace(
    scope: MedusaContainer,
    cart: ShopCart,
    overTheLimitBy: string | null,
    holdUntil: Date,
): Promise<void> {
    const chosen = cart.notes.pickup;
    if (chosen === null) {
        return throwProblem(ProblemCode.TimeMissing, {});
    }
    const [pickup, hours, onlyDay] = await Promise.all([
        readSettings(SettingGroup.Pickup),
        readSettings(SettingGroup.Hours),
        readPreorderDay(scope, cart),
    ]);
    await scope.resolve<PickupService>(PICKUP_MODULE).take(scope, {
        pickup,
        hours,
        owner: { cartId: cart.id },
        wanted: {
            rule: TimeRule.Offered,
            chosen,
            onlyDay,
        },
        holdUntil,
        mayGoOver: overTheLimitBy === null ? null : { person: overTheLimitBy },
    });
}

async function takeCoupons(
    scope: MedusaContainer,
    cart: ShopCart,
    { coupons }: CalculatedCart,
    holdUntil: Date,
): Promise<void> {
    const service = scope.resolve<CouponsService>(COUPONS_MODULE);
    const person = {
        customerId: cart.customer?.id ?? null,
        ...personKeys({
            email: cart.email ?? cart.customer?.email,
            phone: cart.phone,
        }),
    };
    const onCart = cart.promotions.toSorted((one, other) =>
        one.id.localeCompare(other.id),
    );
    for (const { code, id: promotionId } of onCart) {
        const problem = coupons.find((coupon) => coupon.code === code)?.problem;
        if (problem) {
            throwProblem(problem.code, problem.values);
        }
        await service.take(scope, {
            promotionId,
            cartId: cart.id,
            code,
            person,
            holdUntil,
        });
    }
}

async function takePoints(
    scope: MedusaContainer,
    { customer, id: cartId }: ShopCart,
    { amounts }: CalculatedCart,
    holdUntil: Date,
): Promise<void> {
    if (customer === null || amounts.pointsSpent === 0) {
        return;
    }
    const { pointValueHundredths } = await readSettings(SettingGroup.Points);
    await scope.resolve<PointsService>(POINTS_MODULE).hold(scope, {
        customerId: customer.id,
        cartId,
        orderId: null,
        cause: PointsCause.Checkout,
        points: amounts.pointsSpent,
        pointValueHundredths,
        holdUntil,
        mayGoBelowZero: false,
    });
}

export async function takeForCheckout(
    scope: MedusaContainer,
    start: unknown,
): Promise<TakenHolds | null> {
    const { id: cartId, over_the_limit_by: overTheLimitBy } =
        StartOfOrder.parse(start);
    if ((await findOrderOfCart(scope, cartId)) !== null) {
        return null;
    }
    const cart = await readCart(scope, cartId);
    const owner: HoldOwner = { cartId, orderId: null };
    const [calculated, before] = await Promise.all([
        calculateCart(scope, cart),
        readHolds(scope, owner),
    ]);
    const holdUntil = addMinutes(new Date(), CHECKOUT_MINUTES);
    try {
        await takePlace(scope, cart, overTheLimitBy ?? null, holdUntil);
        await takeCoupons(scope, cart, calculated, holdUntil);
        await takePoints(scope, cart, calculated, holdUntil);
    } catch (error) {
        await putHoldsBack(scope, owner, before);
        throw error;
    }
    return { before, owner };
}

completeCartWorkflow.hooks.validate(
    async ({ input }, { container }) =>
        new StepResponse(undefined, await takeForCheckout(container, input)),
    async (taken, { container }) => {
        if (taken) {
            await putHoldsBack(container, taken.owner, taken.before);
        }
    },
);
