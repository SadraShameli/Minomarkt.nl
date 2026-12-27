import { model } from '@medusajs/framework/utils';

export const OrderNote = model
    .define('order_note', {
        id: model.id({ prefix: 'ordnote' }).primaryKey(),
        order_id: model.text(),
        text: model.text(),
        person: model.text().nullable(),
        from_customer: model.boolean().default(false),
        visible_to_customer: model.boolean().default(false),
    })
    .indexes([
        { on: ['order_id'] },
        { on: ['created_at'] },
    ]);
