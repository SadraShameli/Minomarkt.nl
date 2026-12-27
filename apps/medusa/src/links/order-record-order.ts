import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import OrdersModule from '../modules/orders/index.ts';

defineLink(
    {
        linkable: OrdersModule.linkable.orderRecord,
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
    },
    {
        ...OrdersModule.linkable.orderRecord.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
