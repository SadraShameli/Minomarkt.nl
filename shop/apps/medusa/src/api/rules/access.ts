import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { hide } from '../../modules/staff/access/layouts.ts';
import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

const EVERYONE = Object.values(Role);

const MENU = [
    'afhalen',
    'orders',
    'bonnen',
    'beschikbaarheid',
    'aanvragen',
    'products',
    'keuzes',
    'pakketten',
    'kenmerken',
    'inventory',
    'price-lists',
    'promotions',
    'customers',
    'klantgegevens',
    'punten',
    'beoordelingen',
    'cijfers',
    'btw',
    'inhoud',
] as const;

export const access: PartRules = {
    layouts: [
        {
            roles: EVERYONE,
            widgets: Object.fromEntries(
                MENU.map((page, place) => [
                    `core:nav:/${page}`,
                    { order: place + 1 },
                ]),
            ),
            zone: 'sidebar',
        },
        {
            roles: [Role.Staff],
            widgets: hide('core:Notifications'),
            zone: 'topbar',
        },
        {
            roles: EVERYONE,
            widgets: hide(
                'nav-child:/orders:/draft-orders',
                'nav-child:/products:/collections',
                'nav-child:/products:/product-options',
                'nav-child:/promotions:/campaigns',
            ),
            zone: 'sidebar',
        },
        {
            roles: [Role.Staff],
            widgets: hide(
                'core:nav:/btw',
                'core:nav:/inhoud',
                'core:nav:/kenmerken',
                'core:nav:/keuzes',
                'core:nav:/pakketten',
                'core:nav:/price-lists',
                'core:nav:/promotions',
                'nav-child:/customers:/customer-groups',
            ),
            zone: 'sidebar',
        },
        {
            roles: EVERYONE,
            widgets: hide(
                'core:settings-nav:/settings/events',
                'core:settings-nav:/settings/refund-reasons',
                'core:settings-nav:/settings/return-reasons',
                'core:settings-nav:/settings/translations',
                'core:settings-nav:/settings/users',
            ),
            zone: 'settings.sidebar',
        },
        {
            roles: [Role.Staff],
            widgets: hide(
                'core:settings-nav:/settings/locations',
                'core:settings-nav:/settings/product-tags',
                'core:settings-nav:/settings/product-types',
                'core:settings-nav:/settings/publishable-api-keys',
                'core:settings-nav:/settings/regions',
                'core:settings-nav:/settings/sales-channels',
                'core:settings-nav:/settings/search',
                'core:settings-nav:/settings/secret-api-keys',
                'core:settings-nav:/settings/store',
                'core:settings-nav:/settings/tax-regions',
                'core:settings-nav:/settings/workflows',
            ),
            zone: 'settings.sidebar',
        },
        {
            roles: [Role.Staff],
            widgets: hide('core:CustomerGroupSection'),
            zone: 'customer.details',
        },
        {
            roles: EVERYONE,
            widgets: { 'widget:second-step-reason': { order: -1 } },
            zone: 'profile.details',
        },
    ],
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
            method: Method.Get,
            role: Access.Owner,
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
