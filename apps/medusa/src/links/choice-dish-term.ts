import { defineLink } from '@medusajs/framework/utils';

import ChoicesModule from '../modules/choices/index.ts';
import DishModule from '../modules/dish/index.ts';

export default defineLink(
    { linkable: ChoicesModule.linkable.choice, isList: true },
    { linkable: DishModule.linkable.dishTerm, isList: true },
);
