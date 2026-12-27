import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import PeopleModule from '../modules/people/index.ts';

defineLink(
    {
        linkable: PeopleModule.linkable.savedDish,
        field: 'dish_id',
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
        ...PeopleModule.linkable.savedDish.id,
        primaryKey: 'dish_id',
    },
    { readOnly: true },
);
