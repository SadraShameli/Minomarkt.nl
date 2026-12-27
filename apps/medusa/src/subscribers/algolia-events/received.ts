import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { sendOutsideCopy } from '~/lib/outside-copy';
import algoliaOrders from '~/outside-copies/algolia-orders';

const listener = listen(
    ShopEvent.OrderReceived,
    'algolia-events/received',
    async ({ content: { orderId }, scope }) => {
        await sendOutsideCopy(scope, algoliaOrders, orderId);
    },
);

export default listener;
export const config = listener.config;
