import type { MedusaContainer } from '@medusajs/framework/types';
import {
    ContainerRegistrationKeys,
    OrderChangeStatus,
    OrderChangeType,
} from '@medusajs/framework/utils';
import type { RefundsAtBank } from '@minomarkt/money';
import {
    AmountRowKind,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';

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

export function refundsSinceBank(
    refunds: readonly RefundRow[],
    rows: readonly Booked[],
): { readonly at: Date; readonly refunds: RefundsAtBank['refunds'] } | null {
    const ofDishes = refunds
        .filter(
            ({ purpose, state }) =>
                purpose === RefundPurpose.Order && state !== RefundState.Failed,
        )
        .filter((refund) => sharesOf(refund).length > 0)
        .toSorted(
            (one, other) =>
                one.created_at.getTime() - other.created_at.getTime(),
        );
    const first = ofDishes.findIndex(({ created_at: at }) =>
        wasAtBank(at, rows),
    );
    const since = first === -1 ? [] : ofDishes.slice(first);
    const [start] = since;
    return start === undefined
        ? null
        : {
              at: start.created_at,
              refunds: [
                  ...Map.groupBy(since, ({ requested_at: at }) =>
                      at.getTime(),
                  ).values(),
              ].map((action) => action.flatMap(sharesOf)),
          };
}

export async function readRefundsAtBank(
    scope: MedusaContainer,
    orderId: string,
): Promise<RefundsAtBank | null> {
    const rows = await readRows(scope, orderId);
    if (rows.every(({ kind }) => kind !== AmountRowKind.Chargeback)) {
        return null;
    }
    const found = refundsSinceBank(
        await scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
        rows,
    );
    if (found === null) {
        return null;
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order_change',
            fields: ['id'],
            filters: {
                change_type: OrderChangeType.EDIT,
                created_at: { $gte: found.at },
                order_id: orderId,
                status: OrderChangeStatus.CONFIRMED,
            },
        });
    return { isChangedSince: data.length > 0, refunds: found.refunds };
}
