import { model } from '@medusajs/framework/utils';

export const SavedDish = model
    .define('saved_dish', {
        id: model.id({ prefix: 'saved' }).primaryKey(),
        customer_id: model.text(),
        dish_id: model.text(),
    })
    .indexes([
        { on: ['customer_id', 'dish_id'], unique: true },
        { on: ['dish_id'] },
    ]);
