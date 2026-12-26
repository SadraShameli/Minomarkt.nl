import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const access: PartRules = {
    rules: [
        {
            address: '/admin/shop/me',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/shop/confirmations/cancel',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            address: '/admin/shop/content-link',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/settings/:group',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.SettingsChange,
            address: '/admin/shop/settings/:group',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/settings/:group/versions',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.SettingsChange,
            address: '/admin/shop/settings/:group/versions/:number/restore',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/store/shop/settings',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/internal/state',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/internal/staff/exchange',
            method: Method.Post,
            role: Access.Site,
        },
        {
            address: '/internal/staff/check',
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
