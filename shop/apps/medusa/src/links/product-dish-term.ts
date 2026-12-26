import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import DishModule from '../modules/dish/index.ts';

export default defineLink(
    { linkable: ProductModule.linkable.product, isList: true },
    { linkable: DishModule.linkable.dishTerm, isList: true },
);
