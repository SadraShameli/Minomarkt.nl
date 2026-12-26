import { model } from '@medusajs/framework/utils';
import { TermKind } from '@minomarkt/shared/values/catalogue';

export const DishTerm = model
    .define('dish_term', {
        id: model.id({ prefix: 'dishterm' }).primaryKey(),
        kind: model.enum(TermKind),
        name: model.text(),
        address: model.text(),
        description: model.text().nullable(),
        drawing: model.text().nullable(),
        position: model.number().default(0),
        reported_address: model.text().nullable(),
        old_id: model.text().nullable(),
    })
    .indexes([
        { on: ['kind', 'address'], unique: true },
        { on: ['kind', 'position'] },
        { on: ['old_id'], where: 'old_id IS NOT NULL' },
    ]);
