import { OrderMeasuring } from '@minomarkt/shared/shapes/measuring';
import { ReviewRequestState } from '@minomarkt/shared/values/people';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';

import {
    done,
    lines,
    part,
    type PersonSource,
    PersonSourceName,
} from './source';

export const orderExtras: PersonSource = {
    erase: async (scope, { orderIds }) => {
        if (orderIds.length === 0) {
            return done(0);
        }
        const ofOrders = { order_id: [...orderIds] };
        const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
        const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
        const notes = await orders.listOrderNotes(ofOrders, {
            select: ['id'],
            take: null,
        });
        await orders.deleteOrderNotes(notes.map(({ id }) => id));
        await payments.updateRefundRecords({
            data: { reason: null },
            selector: ofOrders,
        });
        await payments.updateCashPayments({
            data: { taken_back_reason: null },
            selector: ofOrders,
        });
        await scope
            .resolve<ReviewsService>(REVIEWS_MODULE)
            .updateReviewRequests({
                data: { state: ReviewRequestState.Stopped },
                selector: { ...ofOrders, state: ReviewRequestState.Planned },
            });
        await orders.updateOrderRecords({
            data: { email_key: null, phone_key: null },
            selector: ofOrders,
        });
        return done(notes.length + orderIds.length);
    },
    export: async (scope, { orderIds }, words) => {
        const { t } = words;
        const records = await scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { measuring: { $ne: null }, order_id: [...orderIds] },
                { order: { placed_at: 'DESC' }, take: null },
            );
        return part(
            t('file.titles.measuring'),
            records.flatMap(({ measuring, visible_number: number }) => {
                const known = OrderMeasuring.safeParse(measuring);
                return known.success
                    ? [
                          {
                              lines: lines(words, {
                                  statistics: known.data.statistics,
                                  measuringNumbers: JSON.stringify(known.data),
                              }),
                              title: t('file.titles.order', { number }),
                          },
                      ]
                    : [];
            }),
        );
    },
    name: PersonSourceName.OrderExtras,
    tables: [
        'cash_payment',
        'order_note',
        'order_record',
        'refund_record',
        'review_request',
    ],
};
