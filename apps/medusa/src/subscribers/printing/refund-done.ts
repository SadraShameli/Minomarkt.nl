import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '~/lib/listen';
import { makeRefundReceipt } from '~/workflows/documents/receipt-mail';

const listener = listen(
    ShopEvent.RefundChanged,
    'printing/refund-done',
    async ({ content: { orderId, refundId }, scope }) => {
        await makeRefundReceipt(scope, orderId, refundId);
    },
    { foundBy: FinderJob.MissingDocuments },
);

export default listener;

export const config = listener.config;
