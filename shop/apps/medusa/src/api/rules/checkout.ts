import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const checkout: PartRules = {
    rules: [
        {
            address: '/store/shop/status',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/pickup',
            limit: [LimitName.PickupSlots],
            method: Method.Get,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/cart/:id/details',
            limit: [LimitName.AjaxCart],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/cart/:id/place',
            limit: [LimitName.CheckoutSubmit],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/orders/:id',
            method: Method.Get,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/withdraw',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
