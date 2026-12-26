import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { syncCard } from '../../workflows/telegram/sync-card.ts';

const listener = listen(
    [
        ShopEvent.OrderReceived,
        ShopEvent.OrderChanged,
        ShopEvent.OrderPickedUp,
        ShopEvent.OrderEnded,
        ShopEvent.RefundChanged,
    ],
    'telegram/order-card',
    async ({ content: { orderId }, scope }) => {
        await syncCard(scope).run({ input: { orderId } });
    },
    { foundBy: FinderJob.OrderAlerts },
);

export default listener;

export const config = listener.config;
