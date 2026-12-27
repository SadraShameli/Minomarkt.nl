import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const medusaStore: PartRules = {
    closed: [
        { address: '/store/carts', methods: [Method.Post] },
        { address: '/store/carts/:id', methods: [Method.Get, Method.Post] },
        { address: '/store/carts/:id/complete', methods: [Method.Post] },
        { address: '/store/carts/:id/customer', methods: [Method.Post] },
        { address: '/store/carts/:id/line-items', methods: [Method.Post] },
        {
            address: '/store/carts/:id/line-items/:line_id',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/store/carts/:id/promotions',
            methods: [Method.Delete, Method.Post],
        },
        {
            address: '/store/carts/:id/shipping-methods',
            methods: [Method.Post],
        },
        { address: '/store/carts/:id/taxes', methods: [Method.Post] },
        { address: '/store/collections', methods: [Method.Get] },
        { address: '/store/collections/:id', methods: [Method.Get] },
        { address: '/store/currencies', methods: [Method.Get] },
        { address: '/store/currencies/:code', methods: [Method.Get] },
        { address: '/store/customers', methods: [Method.Post] },
        { address: '/store/locales', methods: [Method.Get] },
        { address: '/store/orders', methods: [Method.Get] },
        { address: '/store/orders/:id', methods: [Method.Get] },
        {
            address: '/store/orders/:id/transfer/accept',
            methods: [Method.Post],
        },
        {
            address: '/store/orders/:id/transfer/cancel',
            methods: [Method.Post],
        },
        {
            address: '/store/orders/:id/transfer/decline',
            methods: [Method.Post],
        },
        {
            address: '/store/orders/:id/transfer/request',
            methods: [Method.Post],
        },
        { address: '/store/payment-collections', methods: [Method.Post] },
        {
            address: '/store/payment-collections/:id/payment-sessions',
            methods: [Method.Post],
        },
        {
            address:
                '/store/payment-collections/:id/payment-sessions/:session_id',
            methods: [Method.Post],
        },
        { address: '/store/payment-providers', methods: [Method.Get] },
        { address: '/store/product-categories/:id', methods: [Method.Get] },
        { address: '/store/product-options', methods: [Method.Get] },
        { address: '/store/product-options/:id', methods: [Method.Get] },
        { address: '/store/product-tags/:id', methods: [Method.Get] },
        { address: '/store/product-types', methods: [Method.Get] },
        { address: '/store/product-types/:id', methods: [Method.Get] },
        { address: '/store/product-variants', methods: [Method.Get] },
        { address: '/store/product-variants/:id', methods: [Method.Get] },
        { address: '/store/regions/:id', methods: [Method.Get] },
        { address: '/store/return-reasons', methods: [Method.Get] },
        { address: '/store/return-reasons/:id', methods: [Method.Get] },
        { address: '/store/returns', methods: [Method.Post] },
        { address: '/store/search', methods: [Method.Post] },
        { address: '/store/shipping-options', methods: [Method.Get] },
        {
            address: '/store/shipping-options/:id/calculate',
            methods: [Method.Post],
        },
    ],
    rules: [
        {
            address: '/store/customers/me',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/customers/me',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/customers/me/addresses',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/customers/me/addresses',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/customers/me/addresses/:address_id',
            method: Method.Delete,
            role: Access.Customer,
        },
        {
            address: '/store/customers/me/addresses/:address_id',
            method: Method.Get,
            role: Access.Customer,
        },
        {
            address: '/store/customers/me/addresses/:address_id',
            method: Method.Post,
            role: Access.Customer,
        },
        {
            address: '/store/product-categories',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/product-tags',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/products',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/products/:id',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/store/regions',
            method: Method.Get,
            role: Access.Site,
        },
    ],
};
