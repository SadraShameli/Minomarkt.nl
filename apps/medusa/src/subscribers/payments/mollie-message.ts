import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '~/lib/listen';
import { handleMessage } from '~/workflows/payments/handle-message';

const listener = listen(
    ShopEvent.MollieMessage,
    'payments/mollie-message',
    async ({ content, scope }) => {
        await handleMessage(scope, content);
    },
    { foundBy: FinderJob.SyncPayments },
);

export default listener;

export const config = listener.config;
