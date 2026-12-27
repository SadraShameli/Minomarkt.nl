import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules, OrderStatus } from '@medusajs/framework/utils';
import { OrderState } from '@minomarkt/shared/values/order';
import { subDays } from 'date-fns';

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import type { StoppedWork } from '../payments/stopped-work.ts';
import { wasRefused } from '../payments/sync-refunds.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { freeAndAskMollie, refundAndFinish } from './cancel-order.ts';

const DAYS_TO_LOOK_BACK = 3;

async function find(
    scope: MedusaContainer,
    settled: Date,
): Promise<string[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [requested, cancelled] = await Promise.all([
        orders.listOrderRecords(
            {
                state: OrderState.CancelRequested,
                updated_at: { $lte: settled },
            },
            { select: ['id', 'order_id'] },
        ),
        orders.listOrderRecords(
            {
                state: OrderState.Cancelled,
                ended_at: {
                    $gte: subDays(new Date(), DAYS_TO_LOOK_BACK),
                    $lte: settled,
                },
            },
            { select: ['id', 'order_id'] },
        ),
    ]);
    const stillOpen =
        cancelled.length === 0
            ? []
            : await scope.resolve(Modules.ORDER).listOrders(
                  {
                      id: cancelled.map((record) => record.order_id),
                      status: { $ne: OrderStatus.CANCELED },
                  },
                  { select: ['id'] },
              );
    return [
        ...requested.map((record) => record.order_id),
        ...stillOpen.map(({ id }) => id),
    ];
}

async function finish(
    scope: MedusaContainer,
    orderId: string,
): Promise<void> {
    if (!(await freeAndAskMollie(scope, orderId))) {
        return;
    }
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [[request], refunds, money] = await Promise.all([
        orders.listOrderStateChanges(
            { order_id: orderId, to_state: OrderState.CancelRequested },
            { order: { changed_at: 'DESC' }, take: 1 },
        ),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
        readOrderMoney(scope, orderId),
    ]);
    const needsOwner =
        money.leftToRefundCents > 0 &&
        wasRefused(refunds, request ? new Date(request.changed_at) : null);
    if (!needsOwner && money.onTheWayCents === 0) {
        await refundAndFinish(scope, orderId);
    }
}

export const stoppedCancel: StoppedWork = { find, finish };
