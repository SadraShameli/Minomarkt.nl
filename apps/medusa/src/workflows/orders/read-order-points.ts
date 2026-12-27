import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { createStep } from '@medusajs/framework/workflows-sdk';
import {
    AmountRowKind,
    type OrderState,
    PaymentOutcome,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import type { PointsCause } from '~/modules/points/service';
import { readSettings } from '~/modules/system/settings/read';

import { readOrderRecord } from '../place/change-state.ts';
import { depositOf, readLineRows } from '../place/save-line-amounts.ts';
import { readRows, standingRows } from '../place/write-amount-rows.ts';
import {
    type OrderPointsInput,
    settle,
    undoSettled,
} from './order-points.ts';

const OrdersWithCustomer = z.array(
    z.object({
        customer: z.object({ has_account: z.boolean().nullish() }).nullish(),
        customer_id: z.string().nullish(),
    }),
);

const REFUND_KINDS: ReadonlySet<AmountRowKind> = new Set([
    AmountRowKind.Refund,
    AmountRowKind.RefundFailed,
]);

export async function readCustomerOf(
    scope: MedusaContainer,
    orderId: string,
): Promise<string | null> {
    const { data } = await scope.resolve(ContainerRegistrationKeys.QUERY).graph(
        {
            entity: 'order',
            fields: ['customer_id', 'customer.has_account'],
            filters: { id: orderId },
        },
        { throwIfKeyNotFound: true },
    );
    const [order] = OrdersWithCustomer.parse(data);
    return order?.customer?.has_account ? (order.customer_id ?? null) : null;
}

export async function readOrderPoints(
    scope: MedusaContainer,
    orderId: string,
    cause: PointsCause,
    nextState?: OrderState,
): Promise<OrderPointsInput> {
    const [record, customerId, lines, ledger, booked, settings] =
        await Promise.all([
            readOrderRecord(scope, orderId),
            readCustomerOf(scope, orderId),
            readLineRows(scope, orderId),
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
        totalCents: total((line) => line.net_cents),
        refundedCents: -standingRows(ledger)
            .filter(({ kind }) => REFUND_KINDS.has(kind))
            .reduce((sum, row) => sum + row.net_cents, 0),
        depositCents: depositOf(lines),
        pointsDiscountCents: total((line) => line.points_cents),
        holdUntil: record.hold_until,
        settings,
    };
}

interface PointsToSettle {
    readonly cause: PointsCause;
    readonly nextState?: OrderState;
    readonly orderId: string;
}

export const settlePointsOf = createStep(
    'settle-points-of-order',
    async (
        { cause, nextState, orderId }: PointsToSettle,
        { container },
    ) =>
        settle(
            container,
            await readOrderPoints(container, orderId, cause, nextState),
        ),
    undoSettled,
);
