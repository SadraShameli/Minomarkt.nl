import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import ChoicesModule from '../modules/choices/index.ts';

defineLink(
    {
        linkable: ChoicesModule.linkable.dishChoice,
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
        ...ChoicesModule.linkable.dishChoice.id,
        primaryKey: 'variant_id',
        alias: 'dish_variant_choice',
    },
    { readOnly: true },
);
