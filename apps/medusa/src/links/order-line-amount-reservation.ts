import { defineLink } from '@medusajs/framework/utils';
import InventoryModule from '@medusajs/medusa/inventory';

import OrdersModule from '../modules/orders/index.ts';

defineLink(
    {
        linkable: OrdersModule.linkable.orderLineAmount,
        field: 'line_item_id',
        isList: true,
    },
    {
        ...InventoryModule.linkable.reservationItem.id,
        primaryKey: 'line_item_id',
        alias: 'reservation',
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: InventoryModule.linkable.reservationItem,
        field: 'line_item_id',
        isList: true,
    },
    {
        ...OrdersModule.linkable.orderLineAmount.id,
        primaryKey: 'line_item_id',
    },
    { readOnly: true },
);
