import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '~/lib/listen';
import { printFirst } from '~/workflows/printing/print-receipt';

const listener = listen(
    ShopEvent.OrderReceived,
    'printing/order-received',
    async ({ content: { orderId }, scope }) => {
        await printFirst(scope, orderId);
    },
    { foundBy: FinderJob.MissingDocuments },
);

export default listener;

export const config = listener.config;
