import { defineLink } from '@medusajs/framework/utils';
import CartModule from '@medusajs/medusa/cart';

import PickupModule from '../modules/pickup/index.ts';

defineLink(
    {
        linkable: PickupModule.linkable.pickupBooking,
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
        ...PickupModule.linkable.pickupBooking.id,
        primaryKey: 'cart_id',
    },
    { readOnly: true },
);
