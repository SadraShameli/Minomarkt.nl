import { LimitName } from '@minomarkt/shared/limits';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method, ProofPlace } from './types.ts';
import type { PartRules } from './types.ts';

export const requests: PartRules = {
    rules: [
        {
            address: '/store/shop/requests/challenge',
            limit: [LimitName.FormStart],
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/shop/requests/start',
            limit: [LimitName.FormStart],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/requests',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/newsletter',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/newsletter/confirm',
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/wp-json/mino/v1/newsletter/brevo',
            body: { sizeLimit: '64kb' },
            limit: [LimitName.NewsletterWebhook],
            method: Method.Post,
            proof: { name: 'token', place: ProofPlace.Query },
            role: Access.Machine,
        },
        {
            address: '/admin/shop/requests',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/shop/requests/:id',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/shop/requests/:id/read',
            limit: [LimitName.AdminPersonalData],
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.RequestHandle,
            address: '/admin/shop/requests/:id',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.RequestHandle,
            address: '/admin/shop/requests/many',
            method: Method.Post,
            role: Access.Owner,
        },
    ],
};
