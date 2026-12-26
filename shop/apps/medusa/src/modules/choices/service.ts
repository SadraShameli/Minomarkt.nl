import { MedusaService } from '@medusajs/framework/utils';
import { Choice } from './models/choice.ts';
import { ChoiceGroup } from './models/choice-group.ts';
import { DishChoice } from './models/dish-choice.ts';
import { DishChoiceGroup } from './models/dish-choice-group.ts';

export class ChoicesService extends MedusaService({
    Choice,
    ChoiceGroup,
    DishChoice,
    DishChoiceGroup,
}) {}
