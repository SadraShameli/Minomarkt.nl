import { OrderMeasuring } from '@minomarkt/shared/shapes/measuring';
import {
    MeasuringChoice,
    ReviewRequestState,
} from '@minomarkt/shared/values/people';

import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { REVIEWS_MODULE } from '~/modules/reviews/index';
import type { ReviewsService } from '~/modules/reviews/service';
import { dishNamesInLanguage } from '~/workflows/customers/read/dish-names';

import {
    done,
    lines,
    part,
    type PersonSource,
    PersonSourceName,
} from './source';

function clicksOf(measuring: OrderMeasuring) {
    return measuring.statistics === MeasuringChoice.Yes
        ? measuring.algoliaClicks
        : [];
}

function numbersOf(measuring: OrderMeasuring): string {
    if (measuring.statistics === MeasuringChoice.Refused) {
        return '';
    }
    const google = [measuring.clientId, measuring.sessionId].filter(Boolean);
    const algolia =
        measuring.statistics === MeasuringChoice.Yes && measuring.algoliaToken;
    return [
        google.length > 0 && `Google Analytics: ${google.join(', ')}`,
        algolia && `Algolia: ${algolia}`,
    ]
        .filter(Boolean)
        .join('\n');
}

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
        const known = records.flatMap(({ measuring, visible_number }) => {
            const { data } = OrderMeasuring.safeParse(measuring);
            return data ? [{ measuring: data, number: visible_number }] : [];
        });
        const names = await dishNamesInLanguage(
            scope,
            words.locale,
            known.flatMap(({ measuring }) =>
                clicksOf(measuring).map(({ dishId }) => dishId),
            ),
        );
        return part(
            t('file.titles.measuring'),
            known.map(({ measuring, number }) => ({
                lines: lines(words, {
                    statistics: t(`file.statistics.${measuring.statistics}`),
                    marketing: measuring.marketing,
                    measuringNumbers: numbersOf(measuring),
                    chosenAfterSearch: clicksOf(measuring)
                        .map(({ dishId, listName, queryNumber }) =>
                            [
                                names.get(dishId) ?? t('file.titles.oldDish'),
                                listName,
                                queryNumber,
                            ].join(' · '),
                        )
                        .join('\n'),
                }),
                title: t('file.titles.order', { number }),
            })),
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
