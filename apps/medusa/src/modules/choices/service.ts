import { MedusaService } from '@medusajs/framework/utils';

import { Choice } from './models/choice';
import { ChoiceGroup } from './models/choice-group';
import { DishChoice } from './models/dish-choice';
import { DishChoiceGroup } from './models/dish-choice-group';

export class ChoicesService extends MedusaService({
    Choice,
    ChoiceGroup,
    DishChoice,
    DishChoiceGroup,
}) {}
