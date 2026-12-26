import {
    type ChatMessage,
    type MailMessage,
    renderMail,
    type SmsMessage,
} from '@minomarkt/emails';
import { senderOf } from '@minomarkt/emails/lib/sender';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import type { MailContent, MailDetails } from '../../modules/lettermint/service.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import type {
    ChatContent,
    ChatDetails,
} from '../../modules/telegram-chat/service.ts';
import type { MessageRow } from './message-row.ts';
import type { Sending } from './notification.ts';
import type { OpenChat } from './open-chats.ts';
import type { SavedContent } from './saved-content.ts';

const Topics = z.record(z.string(), z.number().int().positive()).nullable();

type Address = Pick<Sending, 'channel' | 'key' | 'template' | 'to'>;

function addressOf(row: MessageRow, to: string): Address {
    return { channel: row.channel, key: row.key, template: row.kind, to };
}

export async function makeMail(
    row: MessageRow,
    message: MailMessage,
    { shop, values }: SavedContent,
    to: string,
): Promise<Sending> {
    const { shopMailbox } = await readSettings(SettingGroup.Messages);
    const { headers, html, subject, text } = await renderMail(
        message,
        values,
        shop,
    );
    const { from, replyTo, route } = senderOf(message.kind, values, {
        mailbox: shopMailbox,
        shop,
    });
    const content: MailContent = { headers, html, replyTo, subject, text };
    const details: MailDetails = { key: row.key, message: row.id, route };
    return { ...addressOf(row, to), content, from, provider_data: details };
}

export function makeSms(
    row: MessageRow,
    message: SmsMessage,
    { shop, values }: SavedContent,
    to: string,
): Sending {
    return {
        ...addressOf(row, to),
        content: { text: message.write(values, shop) },
        provider_data: { key: row.key, message: row.id },
    };
}

export function makeChatMessage(
    row: MessageRow,
    message: ChatMessage,
    { shop, values }: SavedContent,
    chat: OpenChat,
): Sending {
    const { buttons, text } = message.write(values, shop);
    const content: ChatContent = {
        buttons: buttons.map((line) => line.map((button) => ({ ...button }))),
        text,
    };
    const details: ChatDetails = {
        bot: chat.bot,
        isProtected: message.isProtected,
        isSilent: message.isSilent || chat.silent,
        key: row.key,
        message: row.id,
        topic: Topics.parse(chat.topics)?.[message.topic] ?? null,
    };
    return {
        ...addressOf(row, chat.chat_id),
        content,
        provider_data: details,
    };
}
