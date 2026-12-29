import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types';
import type { PartRules } from './types';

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
            address: '/store/shop/me/overview',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/shop/me/ordered-before',
            method: Method.Get,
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
            limit: [LimitName.MagicLinkEmail, LimitName.MagicLinkEmailTotal],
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
            address: '/store/shop/account/link',
            limit: [
                LimitName.MagicLinkIp,
                LimitName.MagicLinkIpDay,
                LimitName.MagicLinkEmail,
                LimitName.MagicLinkEmailTotal,
            ],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/account/link/look',
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/account/link/use',
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/privacy',
            limit: [LimitName.SiteForm, LimitName.MagicLinkEmailTotal],
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/privacy/confirm',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/orders/:id/again',
            limit: [LimitName.Reorder],
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/account/sign-in',
            limit: [
                LimitName.LoginIp,
                LimitName.LoginUser,
                LimitName.LoginUserTotal,
            ],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/account/sign-out',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/account/password',
            limit: [
                LimitName.LostPasswordIp,
                LimitName.MagicLinkIpDay,
                LimitName.LostPasswordIdentifier,
                LimitName.LostPasswordIdentifierTotal,
            ],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/account/password/set',
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/account/password/change',
            limit: [
                LimitName.LoginUser,
                LimitName.LoginUserTotal,
                LimitName.PasswordChange,
            ],
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/account/email',
            limit: [
                LimitName.EmailChange,
                LimitName.MagicLinkEmail,
                LimitName.MagicLinkEmailTotal,
                LimitName.LoginUser,
                LimitName.LoginUserTotal,
            ],
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/shop/account/email/confirm',
            method: Method.Post,
            role: Access.GuestOrCustomer,
        },
        {
            address: '/store/shop/account/email/undo',
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/account/google/start',
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/account/google/finish',
            limit: [LimitName.GoogleSignInIp],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/account/google/disconnect',
            method: Method.Post,
            role: Access.Customer,
        },
    ],
};
