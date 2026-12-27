import { defineLink } from '@medusajs/framework/utils';
import CustomerModule from '@medusajs/medusa/customer';

import PeopleModule from '../modules/people/index.ts';

defineLink(
    {
        linkable: PeopleModule.linkable.savedDish,
        field: 'customer_id',
    },
    {
        linkable: CustomerModule.linkable.customer,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: CustomerModule.linkable.customer,
        field: 'id',
        isList: true,
    },
    {
        ...PeopleModule.linkable.savedDish.id,
        primaryKey: 'customer_id',
    },
    { readOnly: true },
);
