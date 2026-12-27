import { defineLink } from '@medusajs/framework/utils';
import CustomerModule from '@medusajs/medusa/customer';

import ReviewsModule from '../modules/reviews/index.ts';

defineLink(
    {
        linkable: ReviewsModule.linkable.review,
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
        ...ReviewsModule.linkable.review.id,
        primaryKey: 'customer_id',
    },
    { readOnly: true },
);
