import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const content: PartRules = {
    rules: [
        {
            address: '/admin/shop/photos',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/internal/photos',
            method: Method.Get,
            role: Access.Site,
        },
        {
            address: '/internal/photos',
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
