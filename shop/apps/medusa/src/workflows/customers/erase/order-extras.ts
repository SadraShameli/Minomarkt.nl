import { OrderMeasuring } from '@minomarkt/shared/shapes/measuring';
import { ReviewRequestState } from '@minomarkt/shared/values/people';

import { ORDERS_MODULE } from '../../../modules/orders/index.ts';
import type { OrdersService } from '../../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../../modules/payments/index.ts';
import type { PaymentsService } from '../../../modules/payments/service.ts';
import { REVIEWS_MODULE } from '../../../modules/reviews/index.ts';
import type { ReviewsService } from '../../../modules/reviews/service.ts';
import {
    done,
    lines,
    part,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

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
            data: { email_key: null, measuring: null, phone_key: null },
            selector: ofOrders,
        });
        return done(notes.length + orderIds.length);
    },
    export: async (scope, { orderIds }) => {
        const records = await scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { measuring: { $ne: null }, order_id: [...orderIds] },
                { order: { placed_at: 'DESC' }, take: null },
            );
        return part(
            'Meetnummers van de laatste 90 dagen',
            records.flatMap(({ measuring, visible_number: number }) => {
                const known = OrderMeasuring.safeParse(measuring);
                return known.success
                    ? [
                          {
                              lines: lines({
                                  Statistieken: known.data.statistics,
                                  Meetnummers: JSON.stringify(known.data),
                              }),
                              title: `Bestelling ${number}`,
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
