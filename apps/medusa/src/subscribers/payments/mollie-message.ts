import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { handleMessage } from '~/workflows/payments/handle-message';

const listener = listen(
    ShopEvent.MollieMessage,
    'payments/mollie-message',
    async ({ content, scope }) => {
        await handleMessage(scope, content);
    },
);

export default listener;

export const config = listener.config;
