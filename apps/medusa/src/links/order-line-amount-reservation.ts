import { defineLink } from '@medusajs/framework/utils';
import InventoryModule from '@medusajs/medusa/inventory';
import { z } from 'zod';

import OrdersModule from '../modules/orders/index.ts';

const reservation = z
    .object({
        id: z.looseObject({
            field: z.string(),
            linkable: z.string(),
            primaryKey: z.string(),
            serviceName: z.string(),
        }),
    })
    .parse(InventoryModule.linkable.reservationItem);

defineLink(
    {
        linkable: OrdersModule.linkable.orderLineAmount,
        field: 'line_item_id',
        isList: true,
    },
    {
        ...reservation.id,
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
