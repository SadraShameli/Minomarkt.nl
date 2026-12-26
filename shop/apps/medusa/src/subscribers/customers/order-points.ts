import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { checkOrderPoints } from '../../workflows/customers/check-order-points.ts';

const listener = listen(
    [
        ShopEvent.OrderReceived,
        ShopEvent.OrderPickedUp,
        ShopEvent.OrderEnded,
        ShopEvent.RefundChanged,
    ],
    'customers/order-points',
    async ({ content: { orderId }, scope }) => {
        await checkOrderPoints(scope).run({ input: { orderId } });
    },
    { foundBy: FinderJob.ExpirePoints },
);

export default listener;

export const config = listener.config;
