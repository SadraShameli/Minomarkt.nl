import { model } from '@medusajs/framework/utils';
import { ChoiceGroup } from './choice-group.ts';
import { DishChoice } from './dish-choice.ts';

export const Choice = model
    .define('choice', {
        id: model.id({ prefix: 'choice' }).primaryKey(),
        group: model.belongsTo(() => ChoiceGroup, { mappedBy: 'choices' }),
        label: model.text(),
        short_text: model.text().nullable(),
        variant_id: model.text(),
        preselected: model.boolean().default(false),
        available: model.boolean().default(true),
        off_until: model.dateTime().nullable(),
        off_by: model.text().nullable(),
        position: model.number().default(0),
        old_short_name: model.text().nullable(),
        dishes: model.hasMany(() => DishChoice, { mappedBy: 'choice' }),
    })
    .cascades({ delete: ['dishes'] })
    .indexes([
        { on: ['variant_id'] },
        { on: ['available'], where: 'available = false' },
        { on: ['off_until'], where: 'off_until IS NOT NULL' },
        { on: ['old_short_name'], where: 'old_short_name IS NOT NULL' },
    ]);
