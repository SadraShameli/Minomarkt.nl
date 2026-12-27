import { defineLink } from '@medusajs/framework/utils';
import CustomerModule from '@medusajs/medusa/customer';

import PointsModule from '../modules/points/index.ts';

defineLink(
    {
        linkable: PointsModule.linkable.pointsEntry,
        field: 'customer_id',
    },
    {
        linkable: CustomerModule.linkable.customer,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: CustomerModule.linkable.customer,
        field: 'id',
        isList: true,
    },
    {
        ...PointsModule.linkable.pointsEntry.id,
        primaryKey: 'customer_id',
    },
    { readOnly: true },
);
