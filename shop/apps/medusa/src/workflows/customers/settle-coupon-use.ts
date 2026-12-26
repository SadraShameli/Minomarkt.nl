import type { MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import {
    CouponUseState,
    OrderState,
    RefundState,
} from '@minomarkt/shared/values/order';

import { COUPONS_MODULE } from '../../modules/coupons/index.ts';
import type { CouponsService } from '../../modules/coupons/service.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import { readRefundedInFull } from '../../modules/payments/refunded-in-full.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';

const FREED_ALREADY: readonly OrderState[] = [
    OrderState.CancelRequested,
    OrderState.Cancelled,
    OrderState.PaymentExpired,
];

export interface BookedRefund {
    readonly orderId: string;
    readonly refundId: string;
}

interface UseBefore {
    readonly id: string;
    readonly state: CouponUseState;
}

async function wantedState(
    scope: MedusaContainer,
    { orderId, refundId }: BookedRefund,
): Promise<CouponUseState | null> {
    const { state } = await readRecord(
        scope.resolve<OrdersService>(ORDERS_MODULE),
        orderId,
    );
    if (FREED_ALREADY.includes(state)) {
        return null;
    }
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const refunded = await readRefundedInFull(payments, [orderId], refundId);
    if (refunded.has(orderId)) {
        return CouponUseState.GivenBack;
    }
    const [refund] = await payments.listRefundRecords(
        { id: refundId },
        { take: 1 },
    );
    return refund?.state === RefundState.Failed ? CouponUseState.Used : null;
}

export async function settleUses(
    scope: MedusaContainer,
    booked: BookedRefund,
): Promise<UseBefore[]> {
    const wanted = await wantedState(scope, booked);
    if (wanted === null) {
        return [];
    }
    const { orderId } = booked;
    const service = scope.resolve<CouponsService>(COUPONS_MODULE);
    const before = await service.listCouponUses({ order_id: orderId });
    const coupons = new Set(before.map((use) => use.promotion_id));
    for (const promotionId of coupons) {
        await (wanted === CouponUseState.GivenBack
            ? service.giveBack(scope, { orderId, promotionId })
            : service.useAgain(scope, { orderId, promotionId }));
    }
    const after = await service.listCouponUses({ order_id: orderId });
    return before
        .filter(({ id, state }) =>
            after.some((use) => use.id === id && use.state !== state),
        )
        .map(({ id, state }) => ({ id, state }));
}

export const settleCouponUse = createStep(
    'settle-coupon-use',
    async (booked: BookedRefund, { container }) => {
        const before = await settleUses(container, booked);
        return new StepResponse(before.length, before);
    },
    async (before, { container }) => {
        if (before && before.length > 0) {
            await container
                .resolve<CouponsService>(COUPONS_MODULE)
                .updateCouponUses([...before]);
        }
    },
);
