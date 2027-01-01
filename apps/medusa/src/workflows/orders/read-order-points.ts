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
import { readOrderRecord } from '~/workflows/place/change-state';
import {
    depositOf,
    type LineRow,
    readLineRows,
} from '~/workflows/place/save-line-amounts';
import {
    readRows,
    standingRows,
    type StoredRow,
} from '~/workflows/place/write-amount-rows';

import {
    type OrderForPoints,
    type OrderPointsInput,
    settle,
    undoSettled,
} from './order-points';

export const OrderWithCustomer = z.object({
    customer: z.object({ has_account: z.boolean().nullish() }).nullish(),
    customer_id: z.string().nullish(),
});

const REFUND_KINDS: ReadonlySet<AmountRowKind> = new Set([
    AmountRowKind.Refund,
    AmountRowKind.RefundFailed,
]);

export function accountOf({
    customer,
    customer_id: customerId,
}: z.infer<typeof OrderWithCustomer>): string | null {
    return customer?.has_account ? (customerId ?? null) : null;
}

export function amountsForPoints(
    lines: readonly LineRow[],
    ledger: readonly StoredRow[],
): Pick<
    OrderForPoints,
    'depositCents' | 'pointsDiscountCents' | 'refundedCents' | 'totalCents'
> {
    const total = (centsOf: (line: LineRow) => number) =>
        lines.reduce((sum, line) => sum + centsOf(line), 0);
    return {
        totalCents: total((line) => line.net_cents),
        refundedCents: -standingRows(ledger)
            .filter(({ kind }) => REFUND_KINDS.has(kind))
            .reduce((sum, row) => sum + row.net_cents, 0),
        depositCents: depositOf(lines),
        pointsDiscountCents: total((line) => line.points_cents),
    };
}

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
    const [order] = z.array(OrderWithCustomer).parse(data);
    return order === undefined ? null : accountOf(order);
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
    return {
        orderId,
        orderNumber: String(record.visible_number),
        customerId,
        cause,
        state: nextState ?? record.state,
        isPaidOnline: booked.length > 0,
        ...amountsForPoints(lines, ledger),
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
    async ({ cause, nextState, orderId }: PointsToSettle, { container }) =>
        settle(
            container,
            await readOrderPoints(container, orderId, cause, nextState),
        ),
    undoSettled,
);
