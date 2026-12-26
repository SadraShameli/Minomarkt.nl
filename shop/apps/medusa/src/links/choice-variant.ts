import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import ChoicesModule from '../modules/choices/index.ts';

defineLink(
    {
        linkable: ChoicesModule.linkable.choice,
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
        ...ChoicesModule.linkable.choice.id,
        primaryKey: 'variant_id',
    },
    { readOnly: true },
);
