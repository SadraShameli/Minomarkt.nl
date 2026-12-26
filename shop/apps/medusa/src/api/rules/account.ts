import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const account: PartRules = {
    rules: [
        {
            address: '/store/shop/me',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/orders',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/points',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/messages',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/pickup-time',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/claim',
            limit: [LimitName.MagicLinkEmail],
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/postcode',
            limit: [LimitName.Postcode],
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/privacy',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/privacy/confirm',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
