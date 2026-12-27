import { model } from '@medusajs/framework/utils';

import { ChoiceGroup } from './choice-group';
import { DishChoice } from './dish-choice';

export const Choice = model
    .define('choice', {
        id: model.id({ prefix: 'choice' }).primaryKey(),
        group: model.belongsTo(() => ChoiceGroup, { mappedBy: 'choices' }),
        label: model.text().translatable(),
        short_text: model.text().translatable().nullable(),
        variant_id: model.text(),
        preselected: model.boolean().default(false),
        available: model.boolean().default(true),
        off_until: model.dateTime().nullable(),
        off_by: model.text().nullable(),
        position: model.number().default(0),
        dishes: model.hasMany(() => DishChoice, { mappedBy: 'choice' }),
    })
    .cascades({ delete: ['dishes'] })
    .indexes([
        { on: ['variant_id'] },
        { on: ['off_until'], where: 'off_until IS NOT NULL' },
    ]);
