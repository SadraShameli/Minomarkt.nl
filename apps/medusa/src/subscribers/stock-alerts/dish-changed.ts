import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { sendStockAlerts } from '~/workflows/stock-alerts/send-stock-alerts';

const listener = listen(
    ShopEvent.DishChanged,
    'stock-alerts/dish-changed',
    async ({ content: { dishIds }, scope }) => {
        await sendStockAlerts(scope, dishIds);
    },
);

export default listener;

export const config = listener.config;
