import { defineLink } from '@medusajs/framework/utils';
import CustomerModule from '@medusajs/medusa/customer';

import PeopleModule from '../modules/people/index.ts';

defineLink(
    {
        linkable: PeopleModule.linkable.customerProfile,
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
    },
    {
        ...PeopleModule.linkable.customerProfile.id,
        primaryKey: 'customer_id',
    },
    { readOnly: true },
);
