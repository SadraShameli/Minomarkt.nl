import { defineLink } from '@medusajs/framework/utils';
import OrderModule from '@medusajs/medusa/order';

import ReviewsModule from '../modules/reviews/index.ts';

defineLink(
    {
        linkable: ReviewsModule.linkable.review,
        field: 'order_line_id',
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
        ...ReviewsModule.linkable.review.id,
        primaryKey: 'order_line_id',
    },
    { readOnly: true },
);
