import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { sendOutsideCopy } from '../../lib/outside-copy.ts';
import brevo, { pickupSubject } from '../../outside-copies/brevo.ts';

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
