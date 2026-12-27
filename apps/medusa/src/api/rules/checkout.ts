import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types';
import type { PartRules } from './types';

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
            address: '/store/shop/cart/:id/checkout',
            limit: [LimitName.PickupSlots],
            method: Method.Get,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/cart/:id/details',
            limit: [LimitName.CartChange],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/cart/:id/place',
            limit: [LimitName.CheckoutSubmit],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id',
            method: Method.Get,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/pay',
            limit: [LimitName.Reorder],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/way',
            limit: [LimitName.Reorder],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/cancel',
            limit: [LimitName.Reorder],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/change',
            limit: [LimitName.Reorder],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/returned',
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/review-question',
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/orders/:id/withdraw',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
    ],
};
