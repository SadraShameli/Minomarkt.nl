import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { sendStockAlerts } from '../../workflows/stock-alerts/send-stock-alerts.ts';

const listener = listen(
    ShopEvent.DishChanged,
    'stock-alerts/dish-changed',
    async ({ content: { dishIds }, scope }) => {
        await sendStockAlerts(scope, dishIds);
    },
    { foundBy: FinderJob.Reminders },
);

export default listener;

export const config = listener.config;
