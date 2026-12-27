import { ShopEvent } from '@minomarkt/shared/events';

import brevo, { pickupSubject } from '~/integrations/brevo';
import { FinderJob, listen } from '~/lib/listen';
import { sendOutsideCopy } from '~/lib/outside-copy';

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
