import { LimitName } from '@minomarkt/shared/limits';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const messages: PartRules = {
    rules: [
        {
            address: '/admin/shop/orders/:id/messages',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            action: StaffAction.OrderMail,
            address: '/admin/shop/orders/:id/messages',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            address: '/store/shop/stock-alerts/confirm',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/stock-alerts/stop',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/mailbox/confirm',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/store/shop/refusals',
            limit: [LimitName.MeasuringRefusal],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
