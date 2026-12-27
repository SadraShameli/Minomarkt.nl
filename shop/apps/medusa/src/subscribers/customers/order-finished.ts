import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '~/lib/listen';
import { releaseWaitingRequests } from '~/workflows/customers/release-waiting-requests';

const listener = listen(
    [
        ShopEvent.OrderPickedUp,
        ShopEvent.OrderEnded,
        ShopEvent.RefundChanged,
    ],
    'customers/order-finished',
    async ({ scope }) => {
        await releaseWaitingRequests(scope);
    },
    { foundBy: FinderJob.PrivacyRequests },
);

export default listener;

export const config = listener.config;
