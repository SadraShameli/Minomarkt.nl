import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { makeAccountFromOrder } from '../../workflows/account/make-account-from-order.ts';

const listener = listen(
    ShopEvent.OrderReceived,
    'account/order-received',
    async ({ content: { orderId }, scope }) => {
        await makeAccountFromOrder(scope, orderId);
    },
    { foundBy: FinderJob.OrderAccounts },
);

export default listener;
export const config = listener.config;
