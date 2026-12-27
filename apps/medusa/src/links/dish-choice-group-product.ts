import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import ChoicesModule from '../modules/choices/index.ts';

defineLink(
    {
        linkable: ChoicesModule.linkable.dishChoiceGroup,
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
        ...ChoicesModule.linkable.dishChoiceGroup.id,
        primaryKey: 'product_id',
    },
    { readOnly: true },
);
