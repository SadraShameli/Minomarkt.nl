import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { sendOutsideCopy } from '../../lib/outside-copy.ts';
import { OrderEventName } from '../../modules/google-analytics/schemas.ts';
import googleAnalytics from '../../outside-copies/google_analytics.ts';
import { orderEventSubject } from '../../workflows/measuring/send-order-event.ts';

const listener = listen(
    [ShopEvent.OrderReceived, ShopEvent.OrderWaiting],
    'google-analytics/placed',
    async ({ content: { orderId }, scope }) => {
        await sendOutsideCopy(
            scope,
            googleAnalytics,
            orderEventSubject({ event: OrderEventName.OrderPlaced, orderId }),
        );
    },
    { foundBy: FinderJob.OutsideCopies },
);

export default listener;
export const config = listener.config;
