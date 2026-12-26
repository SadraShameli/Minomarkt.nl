import { ShopEvent } from '@minomarkt/shared/events';

import { FinderJob, listen } from '../../lib/listen.ts';
import { sendMessage } from '../../workflows/messages/send-message.ts';

const listener = listen(
    ShopEvent.MessageQueued,
    'messages/message-queued',
    async ({ content: { messageId }, scope }) => {
        await sendMessage(scope).run({ input: { messageId } });
    },
    { foundBy: FinderJob.Messages },
);

export default listener;

export const config = listener.config;
