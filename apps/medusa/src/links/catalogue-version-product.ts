import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import DishModule from '../modules/dish/index.ts';

defineLink(
    {
        linkable: DishModule.linkable.catalogueVersion,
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
        isList: true,
    },
    {
        ...DishModule.linkable.catalogueVersion.id,
        primaryKey: 'product_id',
    },
    { readOnly: true },
);
