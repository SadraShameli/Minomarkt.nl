import { defineLink } from '@medusajs/framework/utils';
import PromotionModule from '@medusajs/medusa/promotion';

import CouponsModule from '../modules/coupons/index.ts';

defineLink(
    {
        linkable: CouponsModule.linkable.couponRule,
        field: 'promotion_id',
    },
    {
        linkable: PromotionModule.linkable.promotion,
    },
    { readOnly: true },
);

defineLink(
    {
        linkable: PromotionModule.linkable.promotion,
        field: 'id',
    },
    {
        ...CouponsModule.linkable.couponRule.id,
        primaryKey: 'promotion_id',
    },
    { readOnly: true },
);
