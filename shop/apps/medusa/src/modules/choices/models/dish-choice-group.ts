import { model } from '@medusajs/framework/utils';
import { ChoiceGroup } from './choice-group.ts';

export const DishChoiceGroup = model
    .define('dish_choice_group', {
        id: model.id({ prefix: 'dishchgr' }).primaryKey(),
        product_id: model.text(),
        group: model.belongsTo(() => ChoiceGroup, { mappedBy: 'dishes' }),
        position: model.number().default(0),
    })
    .indexes([
        { on: ['product_id', 'group_id'], unique: true },
    ]);
