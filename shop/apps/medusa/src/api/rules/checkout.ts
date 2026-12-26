import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const checkout: PartRules = {
    rules: [
        {
            address: '/store/shop/status',
            method: Method.Get,
            role: Access.Site,
        },
    ],
};
