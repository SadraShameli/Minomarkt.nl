import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import DishModule from '../modules/dish/index.ts';

defineLink(
    {
        linkable: DishModule.linkable.dishDetails,
        field: 'product_id',
    },
    {
        linkable: ProductModule.linkable.product,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: ProductModule.linkable.product,
        field: 'id',
    },
    {
        ...DishModule.linkable.dishDetails.id,
        primaryKey: 'product_id',
    },
    { readOnly: true },
);
