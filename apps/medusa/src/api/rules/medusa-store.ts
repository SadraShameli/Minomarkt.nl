import { Access, Method } from './types';
import type { PartRules } from './types';

export const medusaStore: PartRules = {
    rules: [
        {
            address: '/store/customers/me',
            method: Method.Get,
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
            method: Method.Post,
            role: Access.Customer,
        },
    ],
};
