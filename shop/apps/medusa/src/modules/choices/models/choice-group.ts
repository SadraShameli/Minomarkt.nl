import { model } from '@medusajs/framework/utils';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { Choice } from './choice.ts';
import { DishChoiceGroup } from './dish-choice-group.ts';

export const ChoiceGroup = model
    .define('choice_group', {
        id: model.id({ prefix: 'chgroup' }).primaryKey(),
        title: model.text(),
        staff_name: model.text(),
        help_text: model.text().nullable(),
        kind: model.enum(ChoiceKind),
        required: model.boolean().default(false),
        minimum: model.number().default(0),
        maximum: model.number().default(0),
        shown_when_group_id: model.text().nullable(),
        shown_when_choice_ids: model.array().default([]),
        position: model.number().default(0),
        old_id: model.text().nullable(),
        choices: model.hasMany(() => Choice, { mappedBy: 'group' }),
        dishes: model.hasMany(() => DishChoiceGroup, { mappedBy: 'group' }),
    })
    .cascades({ delete: ['choices', 'dishes'] })
    .indexes([
        { on: ['position'] },
        {
            on: ['shown_when_group_id'],
            where: 'shown_when_group_id IS NOT NULL',
        },
        { on: ['old_id'], where: 'old_id IS NOT NULL' },
    ]);
