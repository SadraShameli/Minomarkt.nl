import { ShopEvent } from '@minomarkt/shared/events';

import algoliaOrders from '~/integrations/algolia-orders';
import { FinderJob, listen } from '~/lib/listen';
import { sendOutsideCopy } from '~/lib/outside-copy';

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
