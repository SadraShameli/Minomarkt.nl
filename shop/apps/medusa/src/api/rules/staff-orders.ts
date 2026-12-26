import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const staffOrders: PartRules = {
    rules: [
        {
            address: '/admin/shop/orders/search',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            address: '/admin/shop/orders/:id',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            action: StaffAction.OrderNote,
            address: '/admin/shop/orders/:id/notes',
            method: Method.Post,
            role: Access.Staff,
        },
    ],
};
