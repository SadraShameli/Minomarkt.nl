import { model } from '@medusajs/framework/utils';

export const OrderNote = model
    .define('order_note', {
        id: model.id({ prefix: 'ordnote' }).primaryKey(),
        order_id: model.text(),
        text: model.text(),
        person: model.text().nullable(),
        visible_to_customer: model.boolean().default(false),
    })
    .indexes([
        { on: ['order_id'] },
    ]);
