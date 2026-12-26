import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { hide } from '../../modules/staff/access/layouts.ts';
import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const settings: PartRules = {
    layouts: [
        {
            roles: [Role.Staff],
            widgets: hide(
                'core:settings-nav:/settings/logboek',
                'core:settings-nav:/settings/medewerkers',
                'core:settings-nav:/settings/winkel',
            ),
            zone: 'settings.sidebar',
        },
    ],
    rules: [
        {
            action: StaffAction.OrderingSwitch,
            address: '/admin/shop/ordering',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.OrderingPass,
            address: '/admin/shop/ordering/pass',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/internal/order-pass',
            method: Method.Post,
            role: Access.Site,
        },
        {
            action: StaffAction.PickupHours,
            address: '/admin/shop/pickup/days/:day/hours',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.SystemRefresh,
            address: '/admin/shop/system/refresh',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/system/restart',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.SystemRestart,
            address: '/admin/shop/system/restart',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/staff',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/shop/staff',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/staff/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/shop/staff/:id',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/shop/staff/:id',
            method: Method.Delete,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/shop/staff/:id/invite',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/shop/staff/:id/password-link',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/shop/staff/:id/second-step',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/staff/email/confirm',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/invites',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/invites/:id',
            method: Method.Delete,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/invites/:id/resend',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/users/:id',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.StaffChange,
            address: '/admin/users/:id',
            method: Method.Delete,
            role: Access.Owner,
        },
        {
            action: StaffAction.LogView,
            address: '/admin/shop/log',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.LogView,
            address: '/admin/shop/log/file',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/telegram/chats',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.SettingsChange,
            address: '/admin/shop/telegram/chats',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/status',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            action: StaffAction.MessageRetry,
            address: '/admin/shop/messages/:id/retry',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/speed',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            action: StaffAction.SpeedMeasure,
            address: '/admin/shop/speed/start',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.SpeedMeasure,
            address: '/admin/shop/speed/stop',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.SpeedMeasure,
            address: '/admin/shop/speed/:id',
            method: Method.Delete,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/speed/:id/file',
            method: Method.Get,
            role: Access.Owner,
        },
    ],
};
