import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

const MOST_PEOPLE = 100;

export const medusaAdmin: PartRules = {
    closed: [
        '/admin/inventory-items/:id/location-levels/batch',
        '/admin/inventory-items/export',
        '/admin/products/batch',
        '/admin/products/export',
        '/admin/products/import',
        '/admin/products/imports',
    ],
    rules: [
        {
            address: '/admin/api-keys',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/api-keys/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/campaigns',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/campaigns/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/currencies',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/currencies/:code',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/customer-groups',
            limit: [LimitName.AdminPersonList],
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/customer-groups/:id',
            limit: [LimitName.AdminPersonList],
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/customers',
            limit: [LimitName.AdminPersonList],
            method: Method.Get,
            mostRows: MOST_PEOPLE,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/customers/:id',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/customers/:id/addresses',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/customers/:id/addresses/:address_id',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/feature-flags',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/fulfillment-providers',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/fulfillment-providers/:id/options',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/inventory-items',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/inventory-items/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/inventory-items/:id/location-levels',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/invites',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/invites/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/invites/accept',
            method: Method.Post,
            role: Access.Invited,
        },
        {
            address: '/admin/layouts/:zone/configuration',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/layouts/configurations',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/modules',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/notifications',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/notifications/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/orders',
            limit: [LimitName.AdminPersonList],
            method: Method.Get,
            mostRows: MOST_PEOPLE,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/orders/:id',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/orders/:id/changes',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/orders/:id/line-items',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/orders/:id/preview',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/payments',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/payments/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/payments/payment-providers',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/plugins',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/price-lists',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/price-lists/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/price-lists/:id/prices',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/price-preferences',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/price-preferences/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/product-categories',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-categories/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-options',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-options/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-options/:id/values',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-options/:id/values/:value_id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-tags',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-tags/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-types',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-types/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/product-variants',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/products',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/products/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/products/:id/options',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/products/:id/variants',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/products/:id/variants/:variant_id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/promotions',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/promotions/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/promotions/:id/:rule_type',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/promotions/rule-attribute-options/:rule_type',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address:
                '/admin/promotions/rule-value-options/:rule_type/:rule_attribute_id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/refund-reasons',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/refund-reasons/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/regions',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/regions/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/reservations',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/reservations/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/sales-channels',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/sales-channels/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/search-indexes',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shipping-option-types',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shipping-option-types/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shipping-options',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shipping-options/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shipping-profiles',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shipping-profiles/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/stock-locations',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/stock-locations/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/stores',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/stores/:id',
            method: Method.Get,
            role: Access.Staff,
        },
        {
            address: '/admin/tax-providers',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/tax-rates',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/tax-rates/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/tax-regions',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/tax-regions/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/users',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/users/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/users/:id/auth-providers',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/users/me',
            method: Method.Get,
            role: Access.SettingUp,
        },
        {
            address: '/admin/users/me',
            method: Method.Post,
            role: Access.Staff,
        },
        {
            address: '/admin/workflows-executions',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/workflows-executions/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/workflows-executions/:workflow_id/:transaction_id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address:
                '/admin/workflows-executions/:workflow_id/:transaction_id/subscribe',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/workflows-executions/:workflow_id/subscribe',
            method: Method.Get,
            role: Access.Owner,
        },
    ],
};
