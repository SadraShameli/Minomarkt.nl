import { defineLink } from '@medusajs/framework/utils';
import CustomerModule from '@medusajs/medusa/customer';

import CouponsModule from '../modules/coupons/index.ts';

defineLink(
    {
        linkable: CouponsModule.linkable.couponUse,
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
        ...CouponsModule.linkable.couponUse.id,
        primaryKey: 'customer_id',
    },
    { readOnly: true },
);
