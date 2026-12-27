import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import ReviewsModule from '../modules/reviews/index.ts';

defineLink(
    {
        linkable: ReviewsModule.linkable.reviewRequest,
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
        ...ReviewsModule.linkable.reviewRequest.id,
        primaryKey: 'order_id',
    },
    { readOnly: true },
);
