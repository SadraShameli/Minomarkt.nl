import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const menu: PartRules = {
    rules: [
        {
            address: '/store/shop/me/dishes',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/dishes',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/reviews',
            limit: [LimitName.ProductReview],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
