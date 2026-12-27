import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import OrdersModule from '../modules/orders/index.ts';

defineLink(
    {
        linkable: OrdersModule.linkable.orderStateChange,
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
        ...OrdersModule.linkable.orderStateChange.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
