import {
    CHAT_MESSAGES,
    type ChatMessage,
    type MailMessage,
    MESSAGES,
    type SmsMessage,
} from '@minomarkt/emails';
import type { InferTypeOf } from '@medusajs/framework/types';
import { MessageChannel } from '@minomarkt/shared/values/message-kinds';

import type { Message } from '../../modules/system/models/message.ts';

const ALERT_KEY = 'alert:';

export type MessageRow = InferTypeOf<typeof Message>;

type AnyMessage = ChatMessage | MailMessage | SmsMessage;

type Named = Pick<MessageRow, 'channel' | 'kind'>;

export function findMessage({ channel, kind }: Named): AnyMessage | null {
    const { entries }: { entries: readonly AnyMessage[] } =
        channel === MessageChannel.Email || channel === MessageChannel.Sms
            ? MESSAGES
            : CHAT_MESSAGES;
    return entries.find((entry) => entry.kind === kind) ?? null;
}

export function messageOf(row: Named): AnyMessage {
    const message = findMessage(row);
    if (message === null) {
        throw new Error(
            `No message by ${row.channel} has the kind "${row.kind}"`,
        );
    }
    return message;
}

export function isSms({ channel }: Pick<MessageRow, 'channel'>): boolean {
    return channel === MessageChannel.Sms;
}

export function isAlert({ key }: Pick<MessageRow, 'key'>): boolean {
    return key.startsWith(ALERT_KEY);
}
