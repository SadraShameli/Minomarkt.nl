import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types';
import type { PartRules } from './types';

export const menu: PartRules = {
    rules: [
        {
            address: '/store/shop/menu',
            limit: [LimitName.ProductOptions],
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/menu/now',
            limit: [LimitName.MenuNow],
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/reviews',
            limit: [LimitName.ProductOptions],
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/me/visitor',
            limit: [LimitName.CartChange],
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/dishes',
            limit: [LimitName.CartChange],
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/dishes',
            limit: [LimitName.CartChange],
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/allergens',
            limit: [LimitName.CartChange],
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/allergens',
            limit: [LimitName.CartChange],
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/reviews',
            limit: [LimitName.ProductReview],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/stock-alerts',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
