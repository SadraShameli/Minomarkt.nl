import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { stopChangedJobs } from '../../workflows/printing/handle-print-job.ts';

const listener = listen(
    ShopEvent.OrderChanged,
    'printing/order-changed',
    async ({ content: { orderId }, scope }) => {
        await stopChangedJobs(scope, orderId);
    },
    { foundBy: FinderJob.MissingDocuments },
);

export default listener;

export const config = listener.config;
