import { MedusaService } from '@medusajs/framework/utils';

import { ChoiceGroup } from './models/choice-group.ts';
import { Choice } from './models/choice.ts';
import { DishChoiceGroup } from './models/dish-choice-group.ts';
import { DishChoice } from './models/dish-choice.ts';

export class ChoicesService extends MedusaService({
    Choice,
    ChoiceGroup,
    DishChoice,
    DishChoiceGroup,
}) {}
