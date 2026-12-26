import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const settings: PartRules = {
    rules: [
        {
            action: StaffAction.OrderingPass,
            address: '/admin/shop/ordering/pass',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            address: '/internal/order-pass',
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
