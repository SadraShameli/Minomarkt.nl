import { defineLink } from '@medusajs/framework/utils';
import CartModule from '@medusajs/medusa/cart';

import CouponsModule from '../modules/coupons/index.ts';

defineLink(
    {
        linkable: CouponsModule.linkable.couponUse,
        field: 'cart_id',
    },
    {
        linkable: CartModule.linkable.cart,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: CartModule.linkable.cart,
        field: 'id',
        isList: true,
    },
    {
        ...CouponsModule.linkable.couponUse.id,
        primaryKey: 'cart_id',
    },
    { readOnly: true },
);
