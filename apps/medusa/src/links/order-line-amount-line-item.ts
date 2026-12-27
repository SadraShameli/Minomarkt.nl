import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import OrdersModule from '../modules/orders/index.ts';

defineLink(
    {
        linkable: OrdersModule.linkable.orderLineAmount,
        field: 'line_item_id',
    },
    {
        linkable: OrderModule.linkable.orderLineItem,
        alias: 'line_item',
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: OrderModule.linkable.orderLineItem,
        field: 'id',
        isList: true,
    },
    {
        ...OrdersModule.linkable.orderLineAmount.id,
        primaryKey: 'line_item_id',
        alias: 'line_amount',
    },
    { readOnly: true },
);
