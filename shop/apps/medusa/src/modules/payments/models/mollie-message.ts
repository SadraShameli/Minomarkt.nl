import { model } from '@medusajs/framework/utils';

export const MollieMessage = model
    .define('mollie_message', {
        id: model.id({ prefix: 'molmsg' }).primaryKey(),
        mollie_id: model.text(),
        received_at: model.dateTime(),
        handled_at: model.dateTime().nullable(),
        attempts: model.number().default(0),
        error: model.text().nullable(),
    })
    .indexes([
        { on: ['mollie_id'] },
        { on: ['received_at'] },
        {
            name: 'IDX_mollie_message_not_handled',
            on: ['received_at'],
            where: 'handled_at IS NULL',
        },
    ]);
