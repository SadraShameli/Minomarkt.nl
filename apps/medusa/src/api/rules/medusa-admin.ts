import { LimitName } from '@minomarkt/shared/limits';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

const MOST_PEOPLE = 100;

export const medusaAdmin: PartRules = {
    closed: [
        { address: '/admin/api-keys', methods: [Method.Post] },
        {
            address: '/admin/api-keys/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/api-keys/:id/revoke', methods: [Method.Post] },
        {
            address: '/admin/api-keys/:id/sales-channels',
            methods: [Method.Post],
        },
        { address: '/admin/audit-logs', methods: [Method.Get] },
        { address: '/admin/audit-logs/:id', methods: [Method.Get] },
        { address: '/admin/campaigns', methods: [Method.Post] },
        {
            address: '/admin/campaigns/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/campaigns/:id/promotions', methods: [Method.Post] },
        { address: '/admin/claims', methods: [Method.Get, Method.Post] },
        { address: '/admin/claims/:id', methods: [Method.Get] },
        { address: '/admin/claims/:id/cancel', methods: [Method.Post] },
        { address: '/admin/claims/:id/claim-items', methods: [Method.Post] },
        {
            address: '/admin/claims/:id/claim-items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/claims/:id/inbound/items', methods: [Method.Post] },
        {
            address: '/admin/claims/:id/inbound/items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/claims/:id/inbound/shipping-method',
            methods: [Method.Post],
        },
        {
            address: '/admin/claims/:id/inbound/shipping-method/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/claims/:id/outbound/items', methods: [Method.Post] },
        {
            address: '/admin/claims/:id/outbound/items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/claims/:id/outbound/shipping-method',
            methods: [Method.Post],
        },
        {
            address: '/admin/claims/:id/outbound/shipping-method/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/claims/:id/request',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/cloud/announcement-preferences',
            methods: [Method.Get, Method.Post],
        },
        { address: '/admin/cloud/announcements', methods: [Method.Get] },
        { address: '/admin/collections', methods: [Method.Get, Method.Post] },
        {
            address: '/admin/collections/:id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        { address: '/admin/collections/:id/products', methods: [Method.Post] },
        { address: '/admin/customer-groups', methods: [Method.Post] },
        {
            address: '/admin/customer-groups/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/customer-groups/:id/customers',
            methods: [Method.Post],
        },
        { address: '/admin/customers', methods: [Method.Post] },
        {
            address: '/admin/customers/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/customers/:id/addresses', methods: [Method.Post] },
        {
            address: '/admin/customers/:id/addresses/:address_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/customers/:id/customer-groups',
            methods: [Method.Post],
        },
        { address: '/admin/customers/export', methods: [Method.Post] },
        { address: '/admin/draft-orders', methods: [Method.Get, Method.Post] },
        {
            address: '/admin/draft-orders/:id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/convert-to-order',
            methods: [Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/confirm',
            methods: [Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/items',
            methods: [Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/items/item/:item_id',
            methods: [Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/promotions',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/request',
            methods: [Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/shipping-methods',
            methods: [Method.Post],
        },
        {
            address: '/admin/draft-orders/:id/edit/shipping-methods/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address:
                '/admin/draft-orders/:id/edit/shipping-methods/method/:method_id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/events/delivered', methods: [Method.Get] },
        { address: '/admin/events/delivered/:id', methods: [Method.Get] },
        {
            address: '/admin/events/delivered/:id/payload',
            methods: [Method.Get],
        },
        { address: '/admin/events/failed', methods: [Method.Get] },
        { address: '/admin/events/failed/:id', methods: [Method.Get] },
        { address: '/admin/events/failed/:id/payload', methods: [Method.Get] },
        { address: '/admin/events/failed/discard', methods: [Method.Post] },
        { address: '/admin/events/failed/retry', methods: [Method.Post] },
        {
            address: '/admin/events/failed/retry/preview',
            methods: [Method.Post],
        },
        { address: '/admin/events/queue', methods: [Method.Get] },
        { address: '/admin/events/subscribers', methods: [Method.Get] },
        { address: '/admin/events/summary', methods: [Method.Get] },
        { address: '/admin/exchanges', methods: [Method.Get, Method.Post] },
        { address: '/admin/exchanges/:id', methods: [Method.Get] },
        { address: '/admin/exchanges/:id/cancel', methods: [Method.Post] },
        {
            address: '/admin/exchanges/:id/inbound/items',
            methods: [Method.Post],
        },
        {
            address: '/admin/exchanges/:id/inbound/items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/exchanges/:id/inbound/shipping-method',
            methods: [Method.Post],
        },
        {
            address: '/admin/exchanges/:id/inbound/shipping-method/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/exchanges/:id/outbound/items',
            methods: [Method.Post],
        },
        {
            address: '/admin/exchanges/:id/outbound/items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/exchanges/:id/outbound/shipping-method',
            methods: [Method.Post],
        },
        {
            address: '/admin/exchanges/:id/outbound/shipping-method/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/exchanges/:id/request',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/fulfillment-sets/:id', methods: [Method.Delete] },
        {
            address: '/admin/fulfillment-sets/:id/service-zones',
            methods: [Method.Post],
        },
        {
            address: '/admin/fulfillment-sets/:id/service-zones/:zone_id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        { address: '/admin/fulfillments', methods: [Method.Post] },
        { address: '/admin/fulfillments/:id/cancel', methods: [Method.Post] },
        { address: '/admin/fulfillments/:id/shipment', methods: [Method.Post] },
        { address: '/admin/index/details', methods: [Method.Get] },
        { address: '/admin/index/sync', methods: [Method.Post] },
        { address: '/admin/inventory-items', methods: [Method.Post] },
        {
            address: '/admin/inventory-items/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/inventory-items/:id/location-levels',
            methods: [Method.Post],
        },
        {
            address: '/admin/inventory-items/:id/location-levels/:location_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/inventory-items/:id/location-levels/batch',
            methods: [Method.Post],
        },
        { address: '/admin/inventory-items/export', methods: [Method.Post] },
        {
            address: '/admin/inventory-items/location-levels/batch',
            methods: [Method.Post],
        },
        { address: '/admin/invites', methods: [Method.Post] },
        { address: '/admin/invites/:id', methods: [Method.Delete] },
        { address: '/admin/invites/:id/resend', methods: [Method.Post] },
        {
            address: '/admin/layouts/:zone/configuration',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/locales', methods: [Method.Get] },
        { address: '/admin/locales/:code', methods: [Method.Get] },
        { address: '/admin/order-changes/:id', methods: [Method.Post] },
        { address: '/admin/order-edits', methods: [Method.Post] },
        { address: '/admin/order-edits/:id', methods: [Method.Delete] },
        { address: '/admin/order-edits/:id/confirm', methods: [Method.Post] },
        { address: '/admin/order-edits/:id/items', methods: [Method.Post] },
        {
            address: '/admin/order-edits/:id/items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/order-edits/:id/items/item/:item_id',
            methods: [Method.Post],
        },
        { address: '/admin/order-edits/:id/request', methods: [Method.Post] },
        {
            address: '/admin/order-edits/:id/shipping-method',
            methods: [Method.Post],
        },
        {
            address: '/admin/order-edits/:id/shipping-method/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/orders/:id', methods: [Method.Post] },
        { address: '/admin/orders/:id/archive', methods: [Method.Post] },
        { address: '/admin/orders/:id/cancel', methods: [Method.Post] },
        { address: '/admin/orders/:id/complete', methods: [Method.Post] },
        { address: '/admin/orders/:id/credit-lines', methods: [Method.Post] },
        { address: '/admin/orders/:id/fulfillments', methods: [Method.Post] },
        {
            address: '/admin/orders/:id/fulfillments/:fulfillment_id/cancel',
            methods: [Method.Post],
        },
        {
            address:
                '/admin/orders/:id/fulfillments/:fulfillment_id/mark-as-delivered',
            methods: [Method.Post],
        },
        {
            address: '/admin/orders/:id/fulfillments/:fulfillment_id/shipments',
            methods: [Method.Post],
        },
        {
            address: '/admin/orders/:id/payment-sessions/authorize',
            methods: [Method.Post],
        },
        {
            address: '/admin/orders/:id/shipping-options',
            methods: [Method.Get],
        },
        { address: '/admin/orders/:id/transfer', methods: [Method.Post] },
        {
            address: '/admin/orders/:id/transfer/cancel',
            methods: [Method.Post],
        },
        { address: '/admin/orders/:id/transfer/guest', methods: [Method.Post] },
        { address: '/admin/orders/export', methods: [Method.Post] },
        { address: '/admin/payment-collections', methods: [Method.Post] },
        { address: '/admin/payment-collections/:id', methods: [Method.Delete] },
        {
            address: '/admin/payment-collections/:id/mark-as-paid',
            methods: [Method.Post],
        },
        {
            address: '/admin/payment-collections/:id/payment-sessions',
            methods: [Method.Post],
        },
        { address: '/admin/payments/:id/capture', methods: [Method.Post] },
        { address: '/admin/payments/:id/refund', methods: [Method.Post] },
        { address: '/admin/price-lists', methods: [Method.Post] },
        {
            address: '/admin/price-lists/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/price-lists/:id/prices/batch',
            methods: [Method.Post],
        },
        { address: '/admin/price-lists/:id/products', methods: [Method.Post] },
        { address: '/admin/price-preferences', methods: [Method.Post] },
        {
            address: '/admin/price-preferences/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/product-categories', methods: [Method.Post] },
        {
            address: '/admin/product-categories/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/product-categories/:id/products',
            methods: [Method.Post],
        },
        { address: '/admin/product-options', methods: [Method.Post] },
        {
            address: '/admin/product-options/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/product-options/:id/values/:value_id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/product-tags', methods: [Method.Post] },
        {
            address: '/admin/product-tags/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/product-types', methods: [Method.Post] },
        {
            address: '/admin/product-types/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/products', methods: [Method.Post] },
        {
            address: '/admin/products/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/products/:id/images/:image_id/variants/batch',
            methods: [Method.Post],
        },
        {
            address: '/admin/products/:id/options/batch',
            methods: [Method.Post],
        },
        { address: '/admin/products/:id/variants', methods: [Method.Post] },
        {
            address: '/admin/products/:id/variants/:variant_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/products/:id/variants/:variant_id/images/batch',
            methods: [Method.Post],
        },
        {
            address: '/admin/products/:id/variants/:variant_id/inventory-items',
            methods: [Method.Post],
        },
        {
            address:
                '/admin/products/:id/variants/:variant_id/inventory-items/:inventory_item_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/products/:id/variants/batch',
            methods: [Method.Post],
        },
        {
            address: '/admin/products/:id/variants/inventory-items/batch',
            methods: [Method.Post],
        },
        { address: '/admin/products/batch', methods: [Method.Post] },
        { address: '/admin/products/export', methods: [Method.Post] },
        { address: '/admin/products/import', methods: [Method.Post] },
        {
            address: '/admin/products/import/:transaction_id/confirm',
            methods: [Method.Post],
        },
        { address: '/admin/products/imports', methods: [Method.Post] },
        {
            address: '/admin/products/imports/:transaction_id/confirm',
            methods: [Method.Post],
        },
        { address: '/admin/promotions', methods: [Method.Post] },
        {
            address: '/admin/promotions/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/promotions/:id/buy-rules/batch',
            methods: [Method.Post],
        },
        {
            address: '/admin/promotions/:id/rules/batch',
            methods: [Method.Post],
        },
        {
            address: '/admin/promotions/:id/target-rules/batch',
            methods: [Method.Post],
        },
        {
            address: '/admin/property-labels',
            methods: [Method.Get, Method.Post],
        },
        {
            address: '/admin/property-labels/:id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        { address: '/admin/property-labels/batch', methods: [Method.Post] },
        { address: '/admin/refund-reasons', methods: [Method.Post] },
        {
            address: '/admin/refund-reasons/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/regions', methods: [Method.Post] },
        {
            address: '/admin/regions/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/reservations', methods: [Method.Post] },
        {
            address: '/admin/reservations/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/return-reasons',
            methods: [Method.Get, Method.Post],
        },
        {
            address: '/admin/return-reasons/:id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        { address: '/admin/returns', methods: [Method.Get, Method.Post] },
        { address: '/admin/returns/:id', methods: [Method.Get, Method.Post] },
        { address: '/admin/returns/:id/cancel', methods: [Method.Post] },
        { address: '/admin/returns/:id/dismiss-items', methods: [Method.Post] },
        {
            address: '/admin/returns/:id/dismiss-items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/returns/:id/receive',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/returns/:id/receive-items', methods: [Method.Post] },
        {
            address: '/admin/returns/:id/receive-items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/returns/:id/receive/confirm',
            methods: [Method.Post],
        },
        {
            address: '/admin/returns/:id/request',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/returns/:id/request-items', methods: [Method.Post] },
        {
            address: '/admin/returns/:id/request-items/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/returns/:id/shipping-method',
            methods: [Method.Post],
        },
        {
            address: '/admin/returns/:id/shipping-method/:action_id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/sales-channels', methods: [Method.Post] },
        {
            address: '/admin/sales-channels/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/sales-channels/:id/products',
            methods: [Method.Post],
        },
        { address: '/admin/search', methods: [Method.Get] },
        { address: '/admin/search-indexes/:id', methods: [Method.Delete] },
        {
            address: '/admin/search-indexes/:id/reindex',
            methods: [Method.Post],
        },
        { address: '/admin/shipping-option-types', methods: [Method.Post] },
        {
            address: '/admin/shipping-option-types/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/shipping-options', methods: [Method.Post] },
        {
            address: '/admin/shipping-options/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/shipping-options/:id/rules/batch',
            methods: [Method.Post],
        },
        { address: '/admin/shipping-profiles', methods: [Method.Post] },
        {
            address: '/admin/shipping-profiles/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/stock-locations', methods: [Method.Post] },
        {
            address: '/admin/stock-locations/:id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/admin/stock-locations/:id/fulfillment-providers',
            methods: [Method.Post],
        },
        {
            address: '/admin/stock-locations/:id/fulfillment-sets',
            methods: [Method.Post],
        },
        {
            address: '/admin/stock-locations/:id/sales-channels',
            methods: [Method.Post],
        },
        { address: '/admin/stores/:id', methods: [Method.Post] },
        { address: '/admin/tax-rates', methods: [Method.Post] },
        {
            address: '/admin/tax-rates/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/tax-rates/:id/rules', methods: [Method.Post] },
        {
            address: '/admin/tax-rates/:id/rules/:rule_id',
            methods: [Method.Delete],
        },
        { address: '/admin/tax-regions', methods: [Method.Post] },
        {
            address: '/admin/tax-regions/:id',
            methods: [Method.Delete, Method.Post],
        },
        { address: '/admin/translations', methods: [Method.Get] },
        { address: '/admin/translations/batch', methods: [Method.Post] },
        { address: '/admin/translations/entities', methods: [Method.Get] },
        { address: '/admin/translations/settings', methods: [Method.Get] },
        {
            address: '/admin/translations/settings/batch',
            methods: [Method.Post],
        },
        { address: '/admin/translations/statistics', methods: [Method.Get] },
        { address: '/admin/uploads', methods: [Method.Post] },
        { address: '/admin/uploads/:id', methods: [Method.Delete, Method.Get] },
        { address: '/admin/uploads/presigned-urls', methods: [Method.Post] },
        { address: '/admin/users/:id', methods: [Method.Delete, Method.Post] },
        { address: '/admin/users/:id/reset-password', methods: [Method.Post] },
        {
            address: '/admin/users/:id/roles',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        {
            address: '/admin/users/:id/roles/:role_id',
            methods: [Method.Delete],
        },
        { address: '/admin/views/:entity/columns', methods: [Method.Get] },
        {
            address: '/admin/views/:entity/configurations',
            methods: [Method.Get, Method.Post],
        },
        {
            address: '/admin/views/:entity/configurations/:id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        {
            address: '/admin/views/:entity/configurations/active',
            methods: [Method.Get, Method.Post],
        },
        { address: '/admin/views/entities', methods: [Method.Get] },
        {
            address: '/admin/workflows-executions/:workflow_id/cancel',
            methods: [Method.Post],
        },
        {
            address:
                '/admin/workflows-executions/:workflow_id/compensation/retry',
            methods: [Method.Post],
        },
        {
            address: '/admin/workflows-executions/:workflow_id/run',
            methods: [Method.Post],
        },
        {
            address: '/admin/workflows-executions/:workflow_id/steps/failure',
            methods: [Method.Post],
        },
        {
            address: '/admin/workflows-executions/:workflow_id/steps/success',
            methods: [Method.Post],
        },
        { address: '/rbac/me/permissions', methods: [Method.Get] },
        { address: '/rbac/policies', methods: [Method.Get, Method.Post] },
        {
            address: '/rbac/policies/:id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        { address: '/rbac/policies/:id/roles', methods: [Method.Get] },
        { address: '/rbac/policies/assignable', methods: [Method.Get] },
        { address: '/rbac/roles', methods: [Method.Get, Method.Post] },
        {
            address: '/rbac/roles/:id',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        {
            address: '/rbac/roles/:id/assignments',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        {
            address: '/rbac/roles/:id/policies',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        {
            address: '/rbac/roles/:id/policies/:policy_id',
            methods: [Method.Delete],
        },
        {
            address: '/rbac/roles/:id/users',
            methods: [Method.Delete, Method.Get, Method.Post],
        },
        { address: '/rbac/roles/assignable', methods: [Method.Get] },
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
