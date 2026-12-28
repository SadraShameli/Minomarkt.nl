import { model } from '@medusajs/framework/utils';

import { TelegramChat } from './telegram-chat';

export const TelegramCard = model
    .define('telegram_card', {
        id: model.id({ prefix: 'tgcard' }).primaryKey(),
        chat: model.belongsTo(() => TelegramChat, { mappedBy: 'cards' }),
        order_id: model.text(),
        message_id: model.number(),
        fingerprint: model.text().nullable(),
    })
    .indexes([
        { on: ['chat_id', 'order_id'], unique: true },
        { on: ['order_id'] },
    ]);
