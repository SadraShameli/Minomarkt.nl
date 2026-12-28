import { model } from '@medusajs/framework/utils';

import { TelegramCard } from './telegram-card';

export const TelegramChat = model
    .define('telegram_chat', {
        id: model.id({ prefix: 'tgchat' }).primaryKey(),
        bot: model.text(),
        chat_id: model.text(),
        label: model.text(),
        topics: model.json().nullable(),
        events: model.array(),
        forms: model.array(),
        silent: model.boolean().default(false),
        on: model.boolean().default(true),
        last_fault: model.text().nullable(),
        cards: model.hasMany(() => TelegramCard, { mappedBy: 'chat' }),
    })
    .cascades({ delete: ['cards'] })
    .indexes([{ on: ['bot', 'chat_id'], unique: true }]);
