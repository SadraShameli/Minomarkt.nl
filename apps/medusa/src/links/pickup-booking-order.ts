import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import PickupModule from '../modules/pickup/index.ts';

defineLink(
    {
        linkable: PickupModule.linkable.pickupBooking,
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
        ...PickupModule.linkable.pickupBooking.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
