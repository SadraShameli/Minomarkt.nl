import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '~/lib/listen';
import { sendOutsideCopy } from '~/lib/outside-copy';
import brevo, { pickupSubject } from '~/outside-copies/brevo';

const listener = listen(
    ShopEvent.OrderPickedUp,
    'brevo/picked-up',
    async ({ content: { orderId }, scope }) => {
        await sendOutsideCopy(scope, brevo, pickupSubject(orderId));
    },
    { foundBy: FinderJob.OutsideCopies },
);

export default listener;
export const config = listener.config;
