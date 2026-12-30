import {
    type ChatMessage,
    type MailMessage,
    renderMail,
    type SmsMessage,
} from '@minomarkt/emails';
import { toOrder } from '@minomarkt/emails/chat/alert';
import { senderOf } from '@minomarkt/emails/lib/sender';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import { z } from 'zod';

import { readEnvironment } from '~/environment';
import type { MailContent, MailDetails } from '~/modules/lettermint/service';
import type { ChatContent, ChatDetails } from '~/modules/telegram-chat/service';
import { orderAlertText } from '~/telegram/card';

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
    order?: OrderForStaff,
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
        order,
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
    order?: OrderForStaff,
): Sending {
    const { buttons, text } = message.write(values, shop);
    const rows = buttons.map((line) => line.map((button) => ({ ...button })));
    if (order) {
        const link = toOrder(order.number)(shop);
        if (
            'data' in link &&
            !rows
                .flat()
                .some((button) => 'data' in button && button.data === link.data)
        ) {
            rows.push([link]);
        }
    }
    const content: ChatContent = {
        buttons: rows,
        text: order ? orderAlertText(order, text) : text,
    };
    const details: ChatDetails = {
        bot: chat.bot,
        isProtected: order !== undefined || message.isProtected,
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
