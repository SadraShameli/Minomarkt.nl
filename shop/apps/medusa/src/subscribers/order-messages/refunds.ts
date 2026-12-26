import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { queueRefundMessage } from '../../workflows/order-messages/queue-refund-message.ts';

const listener = listen(
    ShopEvent.RefundChanged,
    'order-messages/refunds',
    async ({ content, scope }) => {
        await queueRefundMessage(scope).run({ input: content });
    },
    { foundBy: FinderJob.Reminders },
);

export default listener;

export const config = listener.config;
