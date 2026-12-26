import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    AmountPart,
    AmountRowKind,
    type OrderState,
    PaymentOutcome,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import type { PointsCause } from '../../modules/points/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readLines } from '../place/save-line-amounts.ts';
import { readRows, standingRows } from '../place/write-amount-rows.ts';
import type { OrderPointsInput } from './order-points.ts';

const REFUND_KINDS: readonly AmountRowKind[] = [
    AmountRowKind.Refund,
    AmountRowKind.RefundFailed,
];

export async function readCustomerOf(
    scope: MedusaContainer,
    orderId: string,
): Promise<string | null> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph(
            {
                entity: 'order',
                fields: ['customer_id', 'customer.has_account'],
                filters: { id: orderId },
            },
            { throwIfKeyNotFound: true },
        );
    const order = data[0];
    return order?.customer?.has_account ? (order.customer_id ?? null) : null;
}

export async function readOrderPoints(
    scope: MedusaContainer,
    orderId: string,
    cause: PointsCause,
    nextState?: OrderState,
): Promise<OrderPointsInput> {
    const [record, customerId, lines, rows, booked, settings] =
        await Promise.all([
            readRecord(scope.resolve<OrdersService>(ORDERS_MODULE), orderId),
            readCustomerOf(scope, orderId),
            readLines(scope, orderId),
            readRows(scope, orderId),
            scope.resolve<PaymentsService>(PAYMENTS_MODULE).listMolliePayments({
                order_id: orderId,
                outcome: PaymentOutcome.Booked,
            }),
            readSettings(SettingGroup.Points),
        ]);
    const total = (centsOf: (line: (typeof lines)[number]) => number) =>
        lines.reduce((sum, line) => sum + centsOf(line), 0);
    return {
        orderId,
        orderNumber: String(record.visible_number),
        customerId,
        cause,
        state: nextState ?? record.state,
        isPaidOnline: booked.length > 0,
        totalCents: total(({ netCents }) => netCents),
        refundedCents: -standingRows(rows)
            .filter(({ kind }) => REFUND_KINDS.includes(kind))
            .reduce((sum, row) => sum + row.net_cents, 0),
        depositCents: total(({ netCents, part }) =>
            part === AmountPart.Deposit ? netCents : 0,
        ),
        pointsDiscountCents: total(({ pointsCents }) => pointsCents),
        holdUntil: record.hold_until,
        settings,
    };
}
