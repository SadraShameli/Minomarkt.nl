import type { MedusaContainer } from '@medusajs/framework/types';
import { AmountRowKind, RefundState } from '@minomarkt/shared/values/order';

import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { readRows, type StoredRow } from '~/workflows/place/write-amount-rows';
import { type RefundRow, sharesOf } from '~/workflows/refunds/refund-shares';

type Booked = Pick<StoredRow, 'created_at' | 'kind' | 'source_id'>;

function wasAtBank(at: Date, rows: readonly Booked[]): boolean {
    return rows.some(
        (taken) =>
            taken.kind === AmountRowKind.Chargeback &&
            taken.created_at <= at &&
            !rows.some(
                ({ created_at: returnedAt, kind, source_id: source }) =>
                    kind === AmountRowKind.ChargebackReversed &&
                    source === taken.source_id &&
                    returnedAt <= at,
            ),
    );
}

export function wasRefundedAtBank(
    refunds: readonly RefundRow[],
    rows: readonly Booked[],
): boolean {
    return refunds.some(
        (refund) =>
            refund.state !== RefundState.Failed &&
            sharesOf(refund).length > 0 &&
            wasAtBank(refund.created_at, rows),
    );
}

export async function readWasRefundedAtBank(
    scope: MedusaContainer,
    orderId: string,
): Promise<boolean> {
    const [rows, refunds] = await Promise.all([
        readRows(scope, orderId),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
    ]);
    return wasRefundedAtBank(refunds, rows);
}
