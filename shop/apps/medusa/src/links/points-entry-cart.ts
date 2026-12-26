import { defineLink } from '@medusajs/framework/utils';
import CartModule from '@medusajs/medusa/cart';

import PointsModule from '../modules/points/index.ts';

defineLink(
    {
        linkable: PointsModule.linkable.pointsEntry,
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
        ...PointsModule.linkable.pointsEntry.id,
        primaryKey: 'cart_id',
    },
    { readOnly: true },
);
