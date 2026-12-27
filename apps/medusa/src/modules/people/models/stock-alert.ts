import { model } from '@medusajs/framework/utils';

export const StockAlert = model
    .define('stock_alert', {
        id: model.id({ prefix: 'stockal' }).primaryKey(),
        dish_id: model.text(),
        email: model.text(),
        confirmed_at: model.dateTime().nullable(),
        sent_at: model.dateTime().nullable(),
        stopped_at: model.dateTime().nullable(),
    })
    .indexes([{ on: ['dish_id'] }, { on: ['email'] }, { on: ['sent_at'] }]);
