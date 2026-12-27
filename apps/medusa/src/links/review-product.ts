import { defineLink } from '@medusajs/framework/utils';
import ProductModule from '@medusajs/medusa/product';

import ReviewsModule from '../modules/reviews/index.ts';

defineLink(
    {
        linkable: ReviewsModule.linkable.review,
        field: 'dish_id',
    },
    {
        linkable: ProductModule.linkable.product,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: ProductModule.linkable.product,
        field: 'id',
        isList: true,
    },
    {
        ...ReviewsModule.linkable.review.id,
        primaryKey: 'dish_id',
    },
    { readOnly: true },
);
