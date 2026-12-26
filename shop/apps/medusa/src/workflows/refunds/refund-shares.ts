import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import { RefundPurpose, RefundState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { RefundRecord } from '../../modules/payments/models/refund-record.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import type { LineRow } from '../place/save-line-amounts.ts';

export type RefundRow = InferTypeOf<typeof RefundRecord>;

const RefundShares = z.array(LineAmounts);

type RefundedColumns = Pick<
    LineRow,
    | 'id'
    | 'refunded_amount'
    | 'refunded_coupon_cents'
    | 'refunded_gross_cents'
    | 'refunded_net_cents'
    | 'refunded_package_cents'
    | 'refunded_points_cents'
    | 'refunded_vat_cents'
>;

export function sharesOf({ lines, purpose }: RefundRow): LineAmounts[] {
    return purpose === RefundPurpose.Order
        ? RefundShares.parse(lines ?? [])
        : [];
}

export function refundedColumns(
    line: Pick<LineRow, 'id' | 'line_item_id' | 'part'>,
    refunds: readonly RefundRow[],
): RefundedColumns {
    const shares = refunds
        .filter(({ state }) => state !== RefundState.Failed)
        .flatMap(sharesOf)
        .filter(
            ({ lineId, part }) =>
                lineId === line.line_item_id && part === line.part,
        );
    const total = (amountOf: (share: LineAmounts) => number): number =>
        shares.reduce((sum, share) => sum + amountOf(share), 0);
    return {
        id: line.id,
        refunded_amount: total(({ pieces }) => pieces),
        refunded_gross_cents: total(({ grossCents }) => grossCents),
        refunded_package_cents: total(({ packageCents }) => packageCents),
        refunded_coupon_cents: total(({ couponCents }) => couponCents),
        refunded_points_cents: total(({ pointsCents }) => pointsCents),
        refunded_net_cents: total(({ netCents }) => netCents),
        refunded_vat_cents: total(({ vatCents }) => vatCents),
    };
}

export async function saveRefundedShares(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [lines, refunds] = await Promise.all([
        orders.listOrderLineAmounts({ order_id: orderId }),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
    ]);
    await orders.updateOrderLineAmounts(
        lines.map((line) => refundedColumns(line, refunds)),
    );
}

export const saveRefundedSharesStep = createStep(
    'save-refunded-shares',
    async (orderId: string, { container }) => {
        await saveRefundedShares(container, orderId);
        return new StepResponse(orderId, orderId);
    },
    async (orderId, { container }) => {
        if (orderId) {
            await saveRefundedShares(container, orderId);
        }
    },
);
