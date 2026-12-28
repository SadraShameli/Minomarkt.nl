import { model } from '@medusajs/framework/utils';

export const TelegramUpdate = model
    .define('telegram_update', {
        id: model.id({ prefix: 'tgupd' }).primaryKey(),
        bot: model.text(),
        number: model.number(),
        content: model.json(),
        received_at: model.dateTime(),
        handled_at: model.dateTime().nullable(),
        attempts: model.number().default(0),
        error: model.text().nullable(),
    })
    .indexes([
        { on: ['bot', 'number'], unique: true },
        { on: ['received_at'], where: 'handled_at IS NULL' },
        { on: ['handled_at'] },
    ]);
