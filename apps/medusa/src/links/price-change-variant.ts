import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import DishModule from '../modules/dish/index.ts';

defineLink(
    {
        linkable: DishModule.linkable.priceChange,
        field: 'variant_id',
    },
    {
        linkable: ProductModule.linkable.productVariant,
        alias: 'variant',
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: ProductModule.linkable.productVariant,
        field: 'id',
        isList: true,
    },
    {
        ...DishModule.linkable.priceChange.id,
        primaryKey: 'variant_id',
    },
    { readOnly: true },
);
