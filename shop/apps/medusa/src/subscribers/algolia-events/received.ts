import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { sendOutsideCopy } from '../../lib/outside-copy.ts';
import algoliaOrders from '../../outside-copies/algolia_orders.ts';

const listener = listen(
    ShopEvent.OrderReceived,
    'algolia-events/received',
    async ({ content: { orderId }, scope }) => {
        await sendOutsideCopy(scope, algoliaOrders, orderId);
    },
    { foundBy: FinderJob.OutsideCopies },
);

export default listener;
export const config = listener.config;
