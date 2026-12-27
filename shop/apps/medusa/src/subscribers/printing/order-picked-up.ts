import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { mailReceipt } from '../../workflows/documents/receipt-mail.ts';
import { cancelUnprinted } from '../../workflows/printing/handle-print-job.ts';

const listener = listen(
    ShopEvent.OrderPickedUp,
    'printing/order-picked-up',
    async ({ content: { orderId }, scope }) => {
        await cancelUnprinted(scope, orderId);
        await mailReceipt(scope, orderId);
    },
    { foundBy: FinderJob.MissingDocuments },
);

export default listener;

export const config = listener.config;
