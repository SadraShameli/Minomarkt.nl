import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { giveAskedAccount } from '~/workflows/account/make-account-from-order';

const listener = listen(
    ShopEvent.OrderReceived,
    'account/order-received',
    async ({ content: { orderId }, scope }) => {
        await giveAskedAccount(scope, orderId);
    },
);

export default listener;
export const config = listener.config;
