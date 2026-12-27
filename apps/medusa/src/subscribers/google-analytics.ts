import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { sendOutsideCopy } from '~/lib/outside-copy';
import { OrderEventName } from '~/modules/google-analytics/schemas';
import googleAnalytics from '~/outside-copies/google-analytics';
import { orderEventSubject } from '~/workflows/measuring/send-order-event';

const listener = listen(
    [
        ShopEvent.OrderReceived,
        ShopEvent.OrderWaiting,
        ShopEvent.OrderPickedUp,
    ],
    'google-analytics',
    async ({ content: { orderId }, event, scope }) => {
        await sendOutsideCopy(
            scope,
            googleAnalytics,
            orderEventSubject({
                event:
                    event === ShopEvent.OrderPickedUp
                        ? OrderEventName.Purchase
                        : OrderEventName.OrderPlaced,
                orderId,
            }),
        );
    },
);

export default listener;

export const config = listener.config;
