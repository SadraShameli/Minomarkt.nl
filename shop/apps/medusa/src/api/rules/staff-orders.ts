import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const staffOrders: PartRules = {
    rules: [
        {
            address: '/admin/shop/orders/:id',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
    ],
};
