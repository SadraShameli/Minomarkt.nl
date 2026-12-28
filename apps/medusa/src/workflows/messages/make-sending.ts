import {
    type ChatMessage,
    type MailMessage,
    renderMail,
    type SmsMessage,
} from '@minomarkt/emails';
import { senderOf } from '@minomarkt/emails/lib/sender';
import { z } from 'zod';

import { readEnvironment } from '~/environment';
import type { MailContent, MailDetails } from '~/modules/lettermint/service';
import type { ChatContent, ChatDetails } from '~/modules/telegram-chat/service';

import type { MessageRow } from './message-row';
import type { Sending } from './notification';
import type { OpenChat } from './open-chats';
import type { SavedContent } from './saved-content';
import { readShopDetails } from './shop-details';

const Topics = z.record(z.string(), z.number().int().positive()).nullable();

type Address = Pick<Sending, 'channel' | 'key' | 'template' | 'to'>;

function addressOf(row: MessageRow, to: string): Address {
    return { channel: row.channel, key: row.key, template: row.kind, to };
}

export async function makeMail(
    row: MessageRow,
    message: MailMessage,
    { language, shop: savedShop, values }: SavedContent,
    to: string,
): Promise<Sending | null> {
    const shop = savedShop.email === '' ? await readShopDetails() : savedShop;
    if (shop.email === '') {
        return null;
    }
    const { headers, html, subject, text } = await renderMail(
        message,
        values,
        shop,
        language,
    );
    const { from, replyTo, route } = senderOf(
        message,
        values,
        shop,
        readEnvironment().EMAIL_FROM,
    );
    const content: MailContent = { headers, html, replyTo, subject, text };
    const details: MailDetails = { key: row.key, message: row.id, route };
    return { ...addressOf(row, to), content, from, provider_data: details };
}

export function makeSms(
    row: MessageRow,
    message: SmsMessage,
    { language, shop, values }: SavedContent,
    to: string,
): Sending {
    return {
        ...addressOf(row, to),
        content: { text: message.write(values, shop, language) },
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
