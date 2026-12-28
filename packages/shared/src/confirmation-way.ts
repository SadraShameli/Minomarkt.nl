import type { MessagesWay } from './shapes/order.ts';
import type { ConfirmationWays } from './shapes/site-settings.ts';
import { MessageChannel } from './values/message-kinds.ts';

export function confirmationWay(
    messagesBy: MessagesWay,
    { confirmsByMail, confirmsBySms }: ConfirmationWays,
): MessagesWay {
    const isOn =
        messagesBy === MessageChannel.Email ? confirmsByMail : confirmsBySms;
    return isOn ? messagesBy : null;
}
