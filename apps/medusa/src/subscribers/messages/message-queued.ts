import { ShopEvent } from '@minomarkt/shared/events';

import { listen } from '~/lib/listen';
import { sendMessage } from '~/workflows/messages/send-message';

const listener = listen(
    ShopEvent.MessageQueued,
    'messages/message-queued',
    async ({ content: { messageId }, scope }) => {
        await sendMessage(scope).run({ input: { messageId } });
    },
);

export default listener;

export const config = listener.config;
