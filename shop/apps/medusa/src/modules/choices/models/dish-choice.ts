import { model } from '@medusajs/framework/utils';
import { Choice } from './choice.ts';

export const DishChoice = model
    .define('dish_choice', {
        id: model.id({ prefix: 'dishch' }).primaryKey(),
        product_id: model.text(),
        choice: model.belongsTo(() => Choice, { mappedBy: 'dishes' }),
        available: model.boolean().nullable(),
        price_cents: model.number().nullable(),
        label: model.text().nullable(),
        variant_id: model.text().nullable(),
        off_until: model.dateTime().nullable(),
        off_by: model.text().nullable(),
    })
    .indexes([
        { on: ['product_id', 'choice_id'], unique: true },
        { on: ['variant_id'], where: 'variant_id IS NOT NULL' },
        { on: ['available'], where: 'available = false' },
        { on: ['off_until'], where: 'off_until IS NOT NULL' },
    ]);
