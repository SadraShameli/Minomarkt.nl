import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { checkOrderPoints } from '~/workflows/customers/check-order-points';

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
);

export default listener;

export const config = listener.config;
