import { model } from '@medusajs/framework/utils';
import { DEFAULT_LOCALE } from '@minomarkt/shared/values/locale';

export const StockAlert = model
    .define('stock_alert', {
        id: model.id({ prefix: 'stockal' }).primaryKey(),
        dish_id: model.text(),
        email: model.text(),
        language: model.text().default(DEFAULT_LOCALE),
        confirmed_at: model.dateTime().nullable(),
        sent_at: model.dateTime().nullable(),
        stopped_at: model.dateTime().nullable(),
    })
    .indexes([{ on: ['dish_id'] }, { on: ['email'] }, { on: ['sent_at'] }]);
