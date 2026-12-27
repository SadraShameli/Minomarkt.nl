import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '~/lib/listen';
import { sendOutsideCopy } from '~/lib/outside-copy';
import { OrderEventName } from '~/modules/google-analytics/schemas';
import googleAnalytics from '~/outside-copies/google_analytics';
import { orderEventSubject } from '~/workflows/measuring/send-order-event';

const listener = listen(
    ShopEvent.OrderPickedUp,
    'google-analytics/picked-up',
    async ({ content: { orderId }, scope }) => {
        await sendOutsideCopy(
            scope,
            googleAnalytics,
            orderEventSubject({ event: OrderEventName.Purchase, orderId }),
        );
    },
    { foundBy: FinderJob.OutsideCopies },
);

export default listener;
export const config = listener.config;
