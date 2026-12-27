import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import PointsModule from '../modules/points/index.ts';

defineLink(
    {
        linkable: PointsModule.linkable.pointsEntry,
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
        ...PointsModule.linkable.pointsEntry.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
