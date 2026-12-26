import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { cancelJobsOfOrder } from '../../workflows/printing/handle-print-job.ts';

const listener = listen(
    ShopEvent.OrderEnded,
    'printing/order-ended',
    async ({ content: { orderId }, scope }) => {
        await cancelJobsOfOrder(scope, orderId);
    },
    { foundBy: FinderJob.MissingDocuments },
);

export default listener;

export const config = listener.config;
