import { model } from '@medusajs/framework/utils';

export const TelegramSession = model
    .define('telegram_session', {
        id: model.id({ prefix: 'tgses' }).primaryKey(),
        key: model.text().unique(),
        content: model.json(),
        expires_at: model.dateTime(),
    })
    .indexes([{ on: ['expires_at'] }]);
