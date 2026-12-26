import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { addMinutes } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Moment } from '@minomarkt/shared/shapes/basics';
import type { PlacedOrder } from '@minomarkt/shared/shapes/order';
import { OrderState } from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponsService } from '../../modules/coupons/service.ts';
import {
    type OrderRow,
    readLastChange,
    readRecord,
} from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import { paidBefore } from '../../modules/orders/paid-before.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { orderAddresses } from '../orders/order-addresses.ts';
import { readCustomerOf } from '../orders/read-order-points.ts';
import { readStateOfNow } from '../place/change-state.ts';

export const UNPAID_STATES: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
];

const OrderWithCoupons = z.object({
    promotions: z
        .array(z.object({ id: z.string(), code: z.string() }).nullish())
        .nullish(),
});

export function isUnpaid(state: OrderState): boolean {
    return UNPAID_STATES.includes(state);
}

export function hasLostHold(
    { hold_until: end, state }: Pick<OrderRow, 'hold_until' | 'state'>,
    now: Date,
): boolean {
    return (
        state === OrderState.PaymentExpired ||
        (end !== null && new Date(end) <= now)
    );
}

export async function readNewHoldEnd(): Promise<Moment> {
    const { holdMinutes } = await readSettings(SettingGroup.Pickup);
    return addMinutes(new Date(), holdMinutes).toISOString();
}

export function readOrderRecord(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderRow> {
    return readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId);
}

export async function refuseState(
    scope: MedusaContainer,
    { order_id: orderId, state }: OrderRow,
): Promise<never> {
    const last = await readLastChange(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    return throwProblem(
        ProblemCode.NotPossibleNow,
        await readStateOfNow(scope, state, last),
    );
}

export async function requireWelcomeOffer(
    scope: MedusaContainer,
    { email_key: emailKey, order_id: orderId, phone_key: phoneKey }: OrderRow,
): Promise<void> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: ['promotions.id', 'promotions.code'],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    const coupons = (OrderWithCoupons.parse(data[0]).promotions ?? []).filter(
        (promotion) => promotion != null,
    );
    if (coupons.length === 0) {
        return;
    }
    const [offer] = await scope
        .resolve<CouponsService>(COUPONS_MODULE)
        .listCouponRules(
            {
                promotion_id: coupons.map(({ id }) => id),
                welcome_offer: true,
            },
            { take: 1 },
        );
    const code = coupons.find(({ id }) => id === offer?.promotion_id)?.code;
    if (code === undefined) {
        return;
    }
    const isUsed = await paidBefore(scope, {
        customerId: await readCustomerOf(scope, orderId),
        emailKey,
        phoneKey,
        exceptOrderId: orderId,
    });
    if (isUsed) {
        throwProblem(ProblemCode.CouponUsed, { code });
    }
}

export async function answerFor(
    scope: MedusaContainer,
    orderId: string,
    payAddress: string | null,
): Promise<PlacedOrder> {
    const { access_key: accessKey, visible_number: visibleNumber } =
        await readOrderRecord(scope, orderId);
    const number = String(visibleNumber);
    return {
        orderId,
        number,
        address: orderAddresses(number, accessKey).address,
        payAddress,
    };
}
