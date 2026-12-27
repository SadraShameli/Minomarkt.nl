import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const medusaStore: PartRules = {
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
