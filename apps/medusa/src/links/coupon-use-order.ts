import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import CouponsModule from '../modules/coupons/index.ts';

defineLink(
    {
        linkable: CouponsModule.linkable.couponUse,
        field: 'order_id',
    },
    {
        linkable: OrderModule.linkable.order,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: OrderModule.linkable.order,
        field: 'id',
        isList: true,
    },
    {
        ...CouponsModule.linkable.couponUse.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
