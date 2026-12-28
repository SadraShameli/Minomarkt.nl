import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { queueRefundMessage } from '~/workflows/order-messages/queue-refund-message';

const listener = listen(
    ShopEvent.RefundChanged,
    'order-messages/refunds',
    async ({ content, scope }) => {
        await queueRefundMessage(scope).run({ input: content });
    },
);

export default listener;

export const config = listener.config;
