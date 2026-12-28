import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { sendOneMessage } from '~/workflows/messages/send-message';

const listener = listen(
    ShopEvent.MessageQueued,
    'messages/message-queued',
    async ({ content, scope }) => {
        await sendOneMessage(scope, content);
    },
);

export default listener;

export const config = listener.config;
